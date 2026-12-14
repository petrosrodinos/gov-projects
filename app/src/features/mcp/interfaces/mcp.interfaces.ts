export interface McpToolSummary {
  name: string;
  title: string;
  scope: "user" | "org";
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

/** The identity provider the organization trusts for AI assistant sign-in (Enterprise Managed Auth). */
export interface McpEnterpriseAuthSettings {
  issuer: string | null;
  /** Value for the identity provider's optional "Tenant ID" field: the organization id. */
  tenant_id: string;
  authorization_server: string;
  mcp_url: string;
  updated_at: string | null;
}

export interface OAuthDecisionResponse {
  redirect_url: string;
}
