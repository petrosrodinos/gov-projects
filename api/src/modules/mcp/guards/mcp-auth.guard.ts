import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { RedisService } from '@/core/databases/redis/redis.service';
import { userAuthCacheKey } from '@/modules/auth/strategies/jwt.strategy';
import { MCP_OAUTH_SCOPE } from '../mcp.constants';
import { McpOAuthProviderService } from '../oauth/mcp-oauth-provider.service';
import { protectedResourceMetadataUrl } from '../utils/mcp-oauth.utils';

const USER_CACHE_TTL_SECONDS = 60;

export interface McpAuthUser {
    id: string;
    role: string;
    client_key: string;
    /** Enterprise Managed Authorization: the only organization this connection may act in. */
    organization_id?: string;
}

/**
 * Accepts only OAuth access tokens issued by this server's authorization server for the MCP
 * resource, and re-checks that the account is still active. Unauthenticated requests get a 401
 * whose WWW-Authenticate header points to the protected resource metadata, which is how MCP
 * clients discover the authorization server and start the sign-in flow.
 */
@Injectable()
export class McpAuthGuard implements CanActivate {
    constructor(
        private readonly oauth: McpOAuthProviderService,
        private readonly prisma: PrismaService,
        private readonly redis: RedisService,
    ) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const http = context.switchToHttp();
        const req = http.getRequest<Request & { user?: McpAuthUser }>();
        const res = http.getResponse<Response>();

        const [scheme, token] = (req.headers.authorization ?? '').split(' ');
        if (scheme?.toLowerCase() !== 'bearer' || !token) return this.reject(res, false);

        const info = await this.oauth.verifyAccessToken(token);
        if (!info) return this.reject(res, true);

        const key = userAuthCacheKey(info.accountId);
        let user = await this.redis.get<{ id: string; role: string; is_active: boolean }>(key);
        if (!user) {
            user = await this.prisma.user.findUnique({ where: { id: info.accountId }, select: { id: true, role: true, is_active: true } });
            if (user) await this.redis.set(key, user, USER_CACHE_TTL_SECONDS);
        }
        if (!user?.is_active) return this.reject(res, true);

        req.user = { id: user.id, role: user.role, client_key: info.clientId, organization_id: info.organizationId };
        return true;
    }

    private reject(res: Response, invalidToken: boolean): never {
        res.setHeader(
            'WWW-Authenticate',
            `Bearer resource_metadata="${protectedResourceMetadataUrl()}", scope="${MCP_OAUTH_SCOPE}"${invalidToken ? ', error="invalid_token", error_description="The access token is invalid or expired"' : ''}`,
        );
        throw new UnauthorizedException({ error: invalidToken ? 'invalid_token' : 'unauthorized', error_description: 'Authorize this client with OAuth (see WWW-Authenticate)' });
    }
}
