/**
 * Public base URL of the API. The OAuth issuer is fixed at startup, so it comes from configuration
 * (`API_PUBLIC_URL`, else `API_URL`) rather than from the request host.
 */
export const apiBaseUrl = (): string => (process.env.API_PUBLIC_URL || process.env.API_URL || `http://localhost:${process.env.PORT || 3000}`).replace(/\/$/, '');

/** Mount path of the OAuth authorization server (oidc-provider). */
export const OAUTH_MOUNT_PATH = '/oauth';

export const oauthIssuer = (): string => `${apiBaseUrl()}${OAUTH_MOUNT_PATH}`;

/** The MCP endpoint, which is also the OAuth resource indicator (RFC 8707) tokens are bound to. */
export const mcpResourceUrl = (): string => `${apiBaseUrl()}/mcp`;

export const protectedResourceMetadataUrl = (): string => `${apiBaseUrl()}/.well-known/oauth-protected-resource/mcp`;

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** Redirect URIs must be https, or http on a loopback host (native/CLI clients), and carry no fragment. */
export const isAllowedRedirectUri = (uri: unknown): boolean => {
    if (typeof uri !== 'string') return false;
    try {
        const url = new URL(uri);
        if (url.hash) return false;
        if (url.protocol === 'https:') return true;
        return url.protocol === 'http:' && LOOPBACK_HOSTS.has(url.hostname);
    } catch {
        return false;
    }
};
