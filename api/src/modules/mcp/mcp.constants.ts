/** Lifetime of the short-lived access token the MCP layer uses for its internal API calls. */
export const MCP_INTERNAL_TOKEN_TTL_SECONDS = 300;

/** Tool responses larger than this are truncated so they fit an LLM context window. */
export const MCP_MAX_RESPONSE_CHARS = 120_000;

/** Binary responses larger than this are not inlined. */
export const MCP_MAX_BINARY_BYTES = 8 * 1024 * 1024;

/** OAuth scope (and resource scope) granted to MCP clients. */
export const MCP_OAUTH_SCOPE = 'mcp';

/** Organization selected with set_active_organization, per user and per MCP client. */
export const mcpActiveOrganizationKey = (userId: string, clientKey: string) => `mcp-active-org:${userId}:${clientKey}`;
export const MCP_ACTIVE_ORGANIZATION_TTL_SECONDS = 90 * 24 * 3600;

export const MCP_SERVER_NAME = 'procurement-intelligence';
export const MCP_SERVER_VERSION = '1.0.0';
