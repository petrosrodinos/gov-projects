export interface McpToolSummary {
  name: string;
  title: string;
  scope: "user" | "org" | "admin";
  read_only: boolean;
  destructive: boolean;
}

export interface McpInfo {
  mcp_url: string;
  transport: "streamable-http";
  tool_count: number;
  tools: McpToolSummary[];
}

export interface RevokeMcpTokensResponse {
  /** Number of assistant authorizations that were removed. */
  revoked: number;
}

export interface OAuthAuthorizeDetails {
  client_name: string;
  client_uri: string | null;
  redirect_host: string | null;
  scope: string;
}

export interface OAuthDecisionResponse {
  redirect_url: string;
}
