import type { ZodRawShape } from 'zod';

/**
 * Who may call a tool:
 * - `user`  — any authenticated user, no organization context
 * - `org`   — runs inside an organization (X-Organization-Id); accepts an optional `organization_id` argument
 * - `admin` — platform administrators only (enforced by the API's PlatformAdminGuard)
 */
export type McpToolScope = 'user' | 'org';

export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

/**
 * Declarative description of one MCP tool. Every tool is a thin wrapper over an existing
 * REST endpoint: the API client forwards the call through the normal HTTP pipeline, so
 * guards, role checks, validation, throttling and audit logging behave exactly as in the app.
 */
export interface McpToolDefinition {
    name: string;
    title: string;
    description: string;
    method: HttpMethod;
    /** Route path with `:param` placeholders, e.g. `opportunities/:id/tracking`. */
    path: string;
    scope: McpToolScope;
    /** Tool arguments. Path params are taken from here by name; the rest go to the query (GET/DELETE) or body. */
    input?: ZodRawShape;
    /** Argument names that must be sent as query parameters even on POST/PATCH. */
    query?: string[];
    /** Send the argument with this name as the whole request body (e.g. a raw JSON object). */
    bodyFrom?: string;
    /** Multipart upload: the argument names holding base64 content, file name and mime type. */
    upload?: { field: string; base64Arg: string; filenameArg: string; mimeTypeArg: string };
    readOnly?: boolean;
    destructive?: boolean;
}

export interface McpAuthContext {
    userId: string;
    role: string;
    /** OAuth client id of the connected MCP client, so each client keeps its own active organization. */
    clientKey?: string;
    /** Organization requested via the X-Organization-Id header of the MCP connection, if any. */
    defaultOrganizationId?: string;
    /** Client IP of the MCP caller, forwarded so throttling stays per client. */
    clientIp?: string;
    /**
     * Set when the connection was authorized with an identity assertion from an issuer an
     * organization trusts (Enterprise Managed Authorization): tools may act in this organization only.
     */
    restrictedOrganizationId?: string;
}

export interface McpApiResult {
    ok: boolean;
    status: number;
    contentType: string;
    body: unknown;
    /** Raw bytes for binary responses (PDF, DOCX, …). */
    binary?: Buffer;
    filename?: string;
}

