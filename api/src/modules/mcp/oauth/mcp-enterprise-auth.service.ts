import { createHash } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { createRemoteJWKSet, decodeJwt, errors as joseErrors, jwtVerify, type JWTPayload } from 'jose';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { RedisService } from '@/core/databases/redis/redis.service';
import { AuditActions, AuditService } from '@/modules/audit/audit.service';
import { mcpResourceUrl, oauthIssuer } from '../utils/mcp-oauth.utils';

/** RFC 7523 JWT bearer grant, used by MCP Enterprise Managed Authorization to redeem an ID-JAG. */
export const JWT_BEARER_GRANT = 'urn:ietf:params:oauth:grant-type:jwt-bearer';
export const ID_JAG_PROFILE = 'urn:ietf:params:oauth:grant-profile:id-jag';
const ID_JAG_TYPE = 'oauth-id-jag+jwt';
const CLOCK_SKEW_SECONDS = 60;
const ISSUER_METADATA_TTL_MS = 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 5000;

export type EnterpriseAuthErrorCode = 'invalid_grant' | 'invalid_target' | 'access_denied';

export class EnterpriseAuthError extends Error {
    constructor(
        readonly code: EnterpriseAuthErrorCode,
        message: string,
    ) {
        super(message);
    }
}

export interface EnterpriseAuthResult {
    userId: string;
    organizationId: string;
    issuer: string;
}

interface IdJagClaims extends JWTPayload {
    client_id?: string;
    email?: string;
    resource?: string | string[];
    aud_tenant?: string;
}

/**
 * Validates Identity Assertion JWT Authorization Grants (ID-JAG) for MCP Enterprise Managed
 * Authorization, e.g. assertions Claude issues for members of a Claude organization.
 *
 * An organization admin registers the identity provider (issuer) their workspace trusts. An
 * assertion from that issuer signs in the matching member of that organization only: the user is
 * found by email and must already belong to the organization, and the resulting MCP access is
 * limited to it.
 */
@Injectable()
export class McpEnterpriseAuthService {
    private readonly logger = new Logger(McpEnterpriseAuthService.name);
    private readonly issuerMetadata = new Map<string, { jwksUri: string; expiresAt: number }>();
    private readonly keySets = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

    constructor(
        private readonly prisma: PrismaService,
        private readonly redis: RedisService,
        private readonly audit: AuditService,
    ) {}

    /** Validates the assertion of a jwt-bearer token request and returns who it signs in. */
    async redeem(assertion: string, clientId: string, requestedResources: string[]): Promise<EnterpriseAuthResult> {
        // 1. Issuer: an exact match with an issuer an organization trusts, before fetching any keys.
        let unverified: IdJagClaims;
        try {
            unverified = decodeJwt(assertion);
        } catch {
            throw new EnterpriseAuthError('invalid_grant', 'The assertion is not a valid JWT');
        }
        const issuer = typeof unverified.iss === 'string' ? unverified.iss : '';
        const trusted = issuer ? await this.prisma.mcpTrustedIssuer.findUnique({ where: { issuer }, select: { organization_id: true } }) : null;
        if (!trusted) throw new EnterpriseAuthError('invalid_grant', 'The assertion issuer is not trusted by any organization in this app');

        // 2-8. Signature (keys from the issuer's metadata), type, audience, client, subject and time.
        const claims = await this.verify(assertion, issuer);
        const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
        if (audience.length !== 1 || audience[0] !== oauthIssuer()) throw new EnterpriseAuthError('invalid_grant', `The assertion audience must be ${oauthIssuer()}`);
        if (claims.client_id !== clientId) throw new EnterpriseAuthError('invalid_grant', 'The assertion was issued to a different client');
        if (!claims.sub) throw new EnterpriseAuthError('invalid_grant', 'The assertion has no subject');
        const now = Math.floor(Date.now() / 1000);
        if (typeof claims.iat !== 'number' || claims.iat > now + CLOCK_SKEW_SECONDS) throw new EnterpriseAuthError('invalid_grant', 'The assertion was issued in the future');
        if (claims.aud_tenant && claims.aud_tenant !== trusted.organization_id) {
            throw new EnterpriseAuthError('invalid_grant', 'The assertion tenant does not match the organization that trusts this issuer');
        }

        // 10. Resource: every resource the assertion names, and the one requested, is this MCP server.
        const claimed = claims.resource === undefined ? [] : Array.isArray(claims.resource) ? claims.resource : [claims.resource];
        if (claimed.some((r) => !sameResource(r, mcpResourceUrl()))) throw new EnterpriseAuthError('invalid_target', `The assertion names a resource other than ${mcpResourceUrl()}`);
        if (requestedResources.some((r) => !sameResource(r, mcpResourceUrl()))) throw new EnterpriseAuthError('invalid_target', `Unknown resource; use ${mcpResourceUrl()}`);

        // 9. Replay: each jti is accepted once per issuer.
        if (!claims.jti) throw new EnterpriseAuthError('invalid_grant', 'The assertion has no jti');
        const replayKey = `oidc:id-jag-jti:${createHash('sha256').update(`${issuer} ${claims.jti}`).digest('hex')}`;
        const fresh = await this.redis.setIfAbsent(replayKey, 1, (claims.exp ?? now) - now + CLOCK_SKEW_SECONDS);
        if (!fresh) throw new EnterpriseAuthError('invalid_grant', 'The assertion was already used');

        // The user: the organization member with this email address.
        const email = typeof claims.email === 'string' ? claims.email.trim() : '';
        if (!email) throw new EnterpriseAuthError('access_denied', 'The assertion carries no email address to match a user');
        const membership = await this.prisma.membership.findFirst({
            where: { organization_id: trusted.organization_id, user: { email: { equals: email, mode: 'insensitive' }, is_active: true } },
            select: { user_id: true },
        });
        if (!membership) throw new EnterpriseAuthError('access_denied', `${email} is not an active member of the organization that trusts this issuer`);

        this.audit.log({
            action: AuditActions.MCP_ENTERPRISE_SIGN_IN,
            organizationId: trusted.organization_id,
            userId: membership.user_id,
            entityType: 'mcp_client',
            entityId: clientId,
            metadata: { issuer },
        });
        return { userId: membership.user_id, organizationId: trusted.organization_id, issuer };
    }

    /** Whether an organization still trusts the issuer an access token was obtained with. */
    async isStillTrusted(organizationId: string, issuer: string): Promise<boolean> {
        const key = `mcp:trusted-issuer:${organizationId}`;
        let current = await this.redis.get<{ issuer: string | null }>(key);
        if (!current) {
            const row = await this.prisma.mcpTrustedIssuer.findUnique({ where: { organization_id: organizationId }, select: { issuer: true } });
            current = { issuer: row?.issuer ?? null };
            await this.redis.set(key, current, 60);
        }
        return current.issuer === issuer;
    }

    async forgetTrustCache(organizationId: string) {
        await this.redis.del(`mcp:trusted-issuer:${organizationId}`);
    }

    private async verify(assertion: string, issuer: string): Promise<IdJagClaims> {
        const keys = await this.keySet(issuer);
        try {
            const { payload } = await jwtVerify<IdJagClaims>(assertion, keys, {
                issuer,
                typ: ID_JAG_TYPE,
                algorithms: ['RS256', 'ES256'],
                clockTolerance: CLOCK_SKEW_SECONDS,
                requiredClaims: ['sub', 'aud', 'exp', 'iat', 'jti', 'client_id'],
            });
            return payload;
        } catch (error) {
            if (error instanceof EnterpriseAuthError) throw error;
            if (error instanceof joseErrors.JOSEError) throw new EnterpriseAuthError('invalid_grant', `Invalid assertion: ${error.message}`);
            throw error;
        }
    }

    /** The issuer's signing keys, from `jwks_uri` in its metadata (never from the assertion itself). */
    private async keySet(issuer: string) {
        let metadata = this.issuerMetadata.get(issuer);
        if (!metadata || metadata.expiresAt < Date.now()) {
            let document: { issuer?: unknown; jwks_uri?: unknown };
            try {
                const response = await fetch(`${issuer.replace(/\/$/, '')}/.well-known/openid-configuration`, {
                    headers: { accept: 'application/json' },
                    redirect: 'error',
                    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
                });
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                document = (await response.json()) as typeof document;
            } catch (error) {
                this.logger.warn(`Could not load metadata of trusted issuer ${issuer}: ${error.message}`);
                throw new EnterpriseAuthError('invalid_grant', 'Could not load the issuer metadata to verify the assertion');
            }
            if (document.issuer !== issuer || typeof document.jwks_uri !== 'string' || !document.jwks_uri.startsWith('https://')) {
                throw new EnterpriseAuthError('invalid_grant', 'The issuer metadata is invalid');
            }
            metadata = { jwksUri: document.jwks_uri, expiresAt: Date.now() + ISSUER_METADATA_TTL_MS };
            this.issuerMetadata.set(issuer, metadata);
        }
        let keys = this.keySets.get(metadata.jwksUri);
        if (!keys) {
            // jose caches the keys and refetches (rate limited) when it meets an unknown `kid`.
            keys = createRemoteJWKSet(new URL(metadata.jwksUri), { timeoutDuration: FETCH_TIMEOUT_MS });
            this.keySets.set(metadata.jwksUri, keys);
        }
        return keys;
    }
}

/** Compares resource URLs ignoring a trailing slash, host case and the default port. */
const sameResource = (a: string, b: string): boolean => {
    const normalize = (value: string) => {
        try {
            const url = new URL(value);
            return `${url.protocol}//${url.host.toLowerCase()}${url.pathname.replace(/\/$/, '')}${url.search}`;
        } catch {
            return value;
        }
    };
    return normalize(a) === normalize(b);
};
