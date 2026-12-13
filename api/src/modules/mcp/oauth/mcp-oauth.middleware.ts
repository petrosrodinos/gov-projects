import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { RedisService } from '@/core/databases/redis/redis.service';
import { isAllowedRedirectUri, OAUTH_MOUNT_PATH } from '../utils/mcp-oauth.utils';
import { McpOAuthProviderService } from './mcp-oauth-provider.service';

/** RFC 8414 / OIDC discovery URLs clients derive from the issuer `<api>/oauth`. */
const DISCOVERY_ALIASES = new Set([
    '/.well-known/oauth-authorization-server/oauth',
    '/.well-known/openid-configuration/oauth',
    '/.well-known/oauth-authorization-server',
]);

/** Requests per minute and IP on the unauthenticated endpoints. */
const RATE_LIMITS: Record<string, number> = { '/register': 20, '/token': 60, '/revoke': 60 };

/**
 * Routes `/oauth/*` (and the discovery aliases) to oidc-provider. Adds what the library leaves
 * to the application: rate limits and the redirect URI policy for dynamically registered clients.
 */
@Injectable()
export class McpOAuthMiddleware implements NestMiddleware {
    constructor(
        private readonly provider: McpOAuthProviderService,
        private readonly redis: RedisService,
    ) {}

    async use(req: Request, res: Response, next: NextFunction) {
        const [pathname, search = ''] = req.originalUrl.split(/\?(.*)/s);
        const query = search ? `?${search}` : '';

        if (DISCOVERY_ALIASES.has(pathname)) {
            req.originalUrl = `${OAUTH_MOUNT_PATH}/.well-known/openid-configuration${query}`;
            return this.provider.handle(req, res, `/.well-known/openid-configuration${query}`);
        }
        if (pathname !== OAUTH_MOUNT_PATH && !pathname.startsWith(`${OAUTH_MOUNT_PATH}/`)) return next();

        const route = pathname.slice(OAUTH_MOUNT_PATH.length) || '/';
        const limit = RATE_LIMITS[route];
        if (limit && req.method === 'POST') {
            const count = await this.redis.increment(`oauth-rate:${route}:${req.ip}`, 60);
            if (count > limit) return oauthError(res, 429, 'slow_down', 'Too many requests, try again in a minute');
        }

        if (route === '/register' && req.method === 'POST') {
            const uris: unknown = req.body?.redirect_uris;
            if (!Array.isArray(uris) || !uris.length || !uris.every(isAllowedRedirectUri)) {
                return oauthError(res, 400, 'invalid_redirect_uri', 'redirect_uris must use https, or http on localhost/127.0.0.1');
            }
        }

        return this.provider.handle(req, res, `${route}${query}`);
    }
}

const oauthError = (res: Response, status: number, error: string, description: string) =>
    res.status(status).set('Cache-Control', 'no-store').json({ error, error_description: description });
