import { createHmac, generateKeyPairSync, randomUUID } from 'node:crypto';
import { Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { Provider, errors, interactionPolicy, type Configuration, type JWK, type KoaContextWithOIDC, type UnknownObject } from 'oidc-provider';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { RedisService } from '@/core/databases/redis/redis.service';
import { AuditActions, AuditService } from '@/modules/audit/audit.service';
import { MCP_OAUTH_SCOPE } from '../mcp.constants';
import { isAllowedRedirectUri, mcpResourceUrl, oauthIssuer } from '../utils/mcp-oauth.utils';
import { accountGrantsKey, createRedisAdapter } from './mcp-oauth.adapter';
import { EnterpriseAuthError, ID_JAG_PROFILE, JWT_BEARER_GRANT, McpEnterpriseAuthService } from './mcp-enterprise-auth.service';

const DAY = 24 * 3600;
const ACCESS_TOKEN_TTL = 3600;
const REFRESH_TOKEN_TTL = 30 * DAY;
const JWKS_KEY = 'oidc:jwks';
/** Scopes the authorization server knows; `mcp` is also the resource scope of the MCP endpoint. */
const SCOPES = ['openid', 'offline_access', MCP_OAUTH_SCOPE];

export interface McpAccessTokenInfo {
    accountId: string;
    clientId: string;
    /** Set for Enterprise Managed Authorization: the only organization the token may act in. */
    organizationId?: string;
    /** The trusted issuer the token was obtained with (Enterprise Managed Authorization). */
    issuer?: string;
}

/** Extra data stored with access tokens issued for an identity assertion. */
interface EnterpriseTokenExtra {
    organization_id: string;
    issuer: string;
}

export interface McpAuthorizationDetails {
    client_name: string;
    client_uri: string | null;
    redirect_host: string | null;
    scope: string;
}

/**
 * OAuth 2.1 authorization server for MCP clients, built on oidc-provider (OpenID Certified).
 * The library implements discovery, dynamic client registration, authorization code + PKCE,
 * resource indicators, refresh token rotation and revocation. The app only supplies storage
 * (Redis), user accounts and the consent step, which happens in the web app.
 *
 * It also supports MCP Enterprise Managed Authorization: a client such as Claude redeems an
 * identity assertion (ID-JAG) from an issuer an organization trusts with the jwt-bearer grant,
 * and receives an access token limited to that organization, without a browser sign-in.
 */
@Injectable()
export class McpOAuthProviderService implements OnModuleInit {
    private readonly logger = new Logger(McpOAuthProviderService.name);
    private provider!: Provider;
    private handler!: ReturnType<Provider['callback']>;
    private Adapter!: ReturnType<typeof createRedisAdapter>;

    constructor(
        private readonly config: ConfigService,
        private readonly redis: RedisService,
        private readonly prisma: PrismaService,
        private readonly audit: AuditService,
        private readonly enterpriseAuth: McpEnterpriseAuthService,
    ) {}

    async onModuleInit() {
        this.Adapter = createRedisAdapter(this.redis);
        this.provider = new Provider(oauthIssuer(), await this.configuration());
        this.provider.proxy = true;
        this.provider.registerGrantType(JWT_BEARER_GRANT, (ctx) => this.redeemIdentityAssertion(ctx), new Set(['assertion', 'scope', 'resource']), new Set(['resource']));
        this.provider.on('server_error', (_ctx, error) => this.logger.error(`OAuth server error: ${error.message}`, error.stack));
        this.handler = this.provider.callback();
    }

    /** Hands a request to oidc-provider. `mountedUrl` is the request path below the mount path. */
    handle(req: Request, res: Response, mountedUrl: string) {
        req.url = mountedUrl;
        return this.handler(req, res);
    }

    /** What the consent page shows for a pending authorization. */
    async authorizationDetails(uid: string): Promise<McpAuthorizationDetails> {
        const interaction = await this.findInteraction(uid);
        const client = await this.provider.Client.find(String(interaction.params.client_id));
        if (!client) throw new NotFoundException('This assistant is no longer registered. Start the connection again.');
        return {
            client_name: client.clientName ?? 'An MCP client',
            client_uri: (client.clientUri as string | undefined) ?? null,
            redirect_host: hostOf(interaction.params.redirect_uri),
            scope: MCP_OAUTH_SCOPE,
        };
    }

    /** Records the signed-in user's decision and returns where the browser continues the OAuth flow. */
    async decide(uid: string, userId: string, approve: boolean): Promise<{ redirect_url: string }> {
        const interaction = await this.findInteraction(uid);
        const clientId = String(interaction.params.client_id);

        if (!approve) {
            interaction.result = { error: 'access_denied', error_description: 'The user denied access' };
        } else {
            let grant = interaction.grantId ? await this.provider.Grant.find(interaction.grantId) : undefined;
            if (!grant || grant.accountId !== userId) grant = new this.provider.Grant({ accountId: userId, clientId });
            grant.addResourceScope(mcpResourceUrl(), MCP_OAUTH_SCOPE);
            const requested = String(interaction.params.scope ?? '').split(' ');
            const oidcScopes = SCOPES.filter((s) => requested.includes(s));
            if (oidcScopes.length) grant.addOIDCScope(oidcScopes.join(' '));
            const grantId = await grant.save();
            interaction.result = { login: { accountId: userId }, consent: { grantId } };
            this.audit.log({ action: AuditActions.MCP_CLIENT_AUTHORIZED, userId, entityType: 'mcp_client', entityId: clientId });
        }

        await interaction.save(Math.max(interaction.exp - Math.floor(Date.now() / 1000), 1));
        return { redirect_url: interaction.returnTo };
    }

    /** Validates an MCP access token: issued by this server, unexpired, for the MCP resource. */
    async verifyAccessToken(token: string): Promise<McpAccessTokenInfo | null> {
        const accessToken = await this.provider.AccessToken.find(token).catch(() => undefined);
        if (!accessToken || accessToken.isExpired) return null;
        const audience = Array.isArray(accessToken.aud) ? accessToken.aud : [accessToken.aud];
        if (!audience.includes(mcpResourceUrl())) return null;
        if (!String(accessToken.scope ?? '').split(' ').includes(MCP_OAUTH_SCOPE)) return null;
        const extra = accessToken.extra as Partial<EnterpriseTokenExtra> | undefined;
        if (extra?.organization_id && extra.issuer) {
            // Removing or changing the trusted issuer cuts off its tokens immediately.
            if (!(await this.enterpriseAuth.isStillTrusted(extra.organization_id, extra.issuer))) return null;
            return { accountId: accessToken.accountId, clientId: accessToken.clientId, organizationId: extra.organization_id, issuer: extra.issuer };
        }
        return { accountId: accessToken.accountId, clientId: accessToken.clientId };
    }

    /** Disconnects every MCP client of the user: deletes their grants and all tokens issued under them. */
    async revokeAll(userId: string): Promise<{ revoked: number }> {
        const grantIds = await this.redis.setMembers(accountGrantsKey(userId));
        const tokens = new this.Adapter('AccessToken');
        const grants = new this.Adapter('Grant');
        for (const grantId of grantIds) {
            await tokens.revokeByGrantId(grantId);
            await grants.destroy(grantId);
        }
        await this.redis.del(accountGrantsKey(userId));
        this.audit.log({ action: AuditActions.MCP_TOKENS_REVOKED, userId, entityType: 'mcp_token', metadata: { grants: grantIds.length } });
        return { revoked: grantIds.length };
    }

    /**
     * Token endpoint handler of the jwt-bearer grant (RFC 7523) for identity assertions (ID-JAG).
     * Issues a short-lived access token for the MCP resource, limited to the organization that
     * trusts the assertion's issuer, and no refresh token: the client exchanges a new assertion.
     */
    private async redeemIdentityAssertion(ctx: KoaContextWithOIDC) {
        const { client, params } = ctx.oidc;
        const assertion = params?.assertion;
        if (!client) throw new errors.InvalidClient('client authentication failed');
        if (typeof assertion !== 'string' || !assertion) throw new errors.InvalidRequest('missing required parameter: assertion');
        const resources = ([] as unknown[]).concat(params?.resource ?? []).map(String);

        let result: Awaited<ReturnType<McpEnterpriseAuthService['redeem']>>;
        try {
            result = await this.enterpriseAuth.redeem(assertion, client.clientId, resources);
        } catch (error) {
            if (error instanceof EnterpriseAuthError) throw new errors.CustomOIDCProviderError(error.code, error.message);
            throw error;
        }

        const grant = new this.provider.Grant({ accountId: result.userId, clientId: client.clientId });
        grant.addResourceScope(mcpResourceUrl(), MCP_OAUTH_SCOPE);
        const grantId = await grant.save();

        const extra: EnterpriseTokenExtra = { organization_id: result.organizationId, issuer: result.issuer };
        const accessToken = new this.provider.AccessToken({ accountId: result.userId, client, grantId, gty: 'jwt_bearer', scope: MCP_OAUTH_SCOPE, extra });
        accessToken.resourceServer = new this.provider.ResourceServer(mcpResourceUrl(), mcpResourceServerInfo());
        const value = await accessToken.save();

        ctx.body = { access_token: value, token_type: 'Bearer', expires_in: accessToken.expiration, scope: MCP_OAUTH_SCOPE };
    }

    private async findInteraction(uid: string) {
        const interaction = await this.provider.Interaction.find(uid);
        if (!interaction) throw new NotFoundException('This authorization request has expired. Start the connection again from your assistant.');
        return interaction;
    }

    private async configuration(): Promise<Configuration> {
        const appUrl = (this.config.get<string>('APP_URL') ?? '').replace(/\/$/, '');
        const secret = this.config.get<string>('JWT_SECRET') ?? '';

        // Every authorization is confirmed by the user signed in to the app, never silently
        // granted from an earlier browser session (which could belong to another account).
        const policy = interactionPolicy.base();
        policy
            .get('login')!
            .checks.add(
                new interactionPolicy.Check('confirm_in_app', 'The signed-in user confirms every authorization', (ctx) =>
                    ctx.oidc.result?.login ? interactionPolicy.Check.NO_NEED_TO_PROMPT : interactionPolicy.Check.REQUEST_PROMPT,
                ),
            );

        return {
            adapter: this.Adapter,
            jwks: { keys: [await this.signingKey()] },
            cookies: { keys: [createHmac('sha256', secret).update('mcp-oauth-cookies').digest('base64url')] },
            scopes: SCOPES,
            responseTypes: ['code'],
            clientDefaults: {
                grant_types: ['authorization_code', 'refresh_token'],
                response_types: ['code'],
                token_endpoint_auth_method: 'none',
            },
            routes: {
                authorization: '/authorize',
                token: '/token',
                registration: '/register',
                revocation: '/revoke',
                jwks: '/jwks',
                userinfo: '/userinfo',
            },
            features: {
                devInteractions: { enabled: false },
                registration: { enabled: true },
                revocation: { enabled: true },
                rpInitiatedLogout: { enabled: false },
                resourceIndicators: {
                    enabled: true,
                    defaultResource: () => mcpResourceUrl(),
                    useGrantedResource: () => true,
                    getResourceServerInfo: (_ctx, resourceIndicator) => {
                        if (resourceIndicator !== mcpResourceUrl()) throw new errors.InvalidTarget(`unknown resource ${resourceIndicator}`);
                        return mcpResourceServerInfo();
                    },
                },
                // Clients may use the URL of their metadata document as client_id (Claude does,
                // and requires it for Enterprise Managed Authorization, which has no registration step).
                clientIdMetadataDocument: {
                    enabled: true,
                    ack: 'draft-03',
                    allowFetch: async (_ctx, clientId) => isPublicHttpsUrl(clientId),
                    allowClient: async (_ctx, client) => client.redirectUris.every(isAllowedRedirectUri),
                },
            },
            discovery: { authorization_grant_profiles_supported: [ID_JAG_PROFILE] },
            // Keeps the organization limit set on access tokens for identity assertions (oidc-provider
            // replaces a token's `extra` with what this returns when it saves the token).
            extraTokenClaims: async (_ctx, token) => (token as unknown as { extra?: UnknownObject }).extra,
            // MCP clients ask for the `mcp` scope, not `offline_access`; refresh tokens keep them connected.
            issueRefreshToken: async (_ctx, client) => client.grantTypeAllowed('refresh_token'),
            rotateRefreshToken: true,
            ttl: {
                AccessToken: ACCESS_TOKEN_TTL,
                AuthorizationCode: 600,
                RefreshToken: REFRESH_TOKEN_TTL,
                // Grants behind identity assertions last as long as their access token (no refresh token).
                Grant: (ctx) => (ctx?.oidc?.params?.grant_type === JWT_BEARER_GRANT ? ACCESS_TOKEN_TTL : REFRESH_TOKEN_TTL),
                Interaction: 3600,
                Session: 3600,
                IdToken: 3600,
            },
            interactions: {
                policy,
                url: (_ctx, interaction) => `${appUrl}/oauth/authorize?uid=${encodeURIComponent(interaction.uid)}`,
            },
            findAccount: async (_ctx, sub) => {
                const user = await this.prisma.user.findUnique({ where: { id: sub }, select: { id: true, is_active: true } });
                if (!user?.is_active) return undefined;
                return { accountId: user.id, claims: async () => ({ sub: user.id }) };
            },
        };
    }

    /** RSA signing key (needed by oidc-provider for ID tokens), generated once and shared through Redis. */
    private async signingKey(): Promise<JWK> {
        const existing = await this.redis.get<JWK>(JWKS_KEY);
        if (existing) return existing;
        const release = await this.redis.acquireLock(JWKS_KEY, 30);
        try {
            const again = await this.redis.get<JWK>(JWKS_KEY);
            if (again) return again;
            const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
            const jwk = { ...(privateKey.export({ format: 'jwk' }) as JWK), kid: randomUUID(), use: 'sig', alg: 'RS256' };
            await this.redis.set(JWKS_KEY, jwk);
            return jwk;
        } finally {
            await release?.();
        }
    }
}

const mcpResourceServerInfo = () => ({
    scope: MCP_OAUTH_SCOPE,
    audience: mcpResourceUrl(),
    accessTokenTTL: ACCESS_TOKEN_TTL,
    accessTokenFormat: 'opaque' as const,
});

/** Client metadata documents are fetched only from public https hosts (no IP literals or internal names). */
const isPublicHttpsUrl = (value: string): boolean => {
    try {
        const { protocol, hostname } = new URL(value);
        if (protocol !== 'https:' || !hostname.includes('.')) return false;
        if (/^[\d.]+$/.test(hostname) || hostname.startsWith('[')) return false;
        return !/(^|\.)(localhost|local|internal|lan|home|intranet|corp)$/i.test(hostname);
    } catch {
        return false;
    }
};

const hostOf = (uri: unknown): string | null => {
    try {
        return typeof uri === 'string' ? new URL(uri).host : null;
    } catch {
        return null;
    }
};
