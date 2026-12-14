import { Injectable, Logger } from '@nestjs/common';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import type { McpApiResult, McpAuthContext, McpToolDefinition } from '../interfaces/mcp.interface';
import { MCP_MAX_BINARY_BYTES, MCP_MAX_RESPONSE_CHARS, MCP_SERVER_NAME, MCP_SERVER_VERSION } from '../mcp.constants';
import { MCP_TOOLS } from '../tools';
import { McpApiClientService } from './mcp-api-client.service';
import { McpOrganizationContextService } from './mcp-organization-context.service';

const ORGANIZATION_ID_ARG = 'organization_id';

/**
 * Account-level tools that reach beyond one organization (listing or joining others, creating
 * organizations, editing the profile). Hidden from connections limited to one organization.
 */
const CROSS_ORGANIZATION_TOOLS = new Set(['list_my_organizations', 'create_organization', 'accept_invitation', 'update_my_profile', 'suggest_organization_offer']);

const SERVER_INSTRUCTIONS = `Procurement intelligence platform: public tenders (opportunities), preliminary consultations, historical contracts/awards/payments, market analytics, and the organization's workspace (monitoring projects, matches, tasks, comments, proposals, notifications).

- Organizations: organization-scoped tools act in the active organization. Use get_active_organization to see it and the user's other organizations, and set_active_organization (name or id) when the user wants to switch; the choice is remembered for this client. To ask about another organization for a single call without switching, pass its organization_id.
- Ids are UUIDs; get them from list/search tools. Use list_organization_members for user ids (assignees, task owners, mentions).
- Use search_cpv, list_regions, find_authorities and find_suppliers to resolve filter values. List tools are paginated (page, limit ≤ 100).
- Tools marked as consuming AI quota cost money; check get_organization_ai_quota if unsure.
- Role requirements (VIEWER < MEMBER < ADMIN < OWNER) are enforced by the platform; a 403 means the user's role is insufficient.`;

/** Builds a per-request MCP server exposing the platform tools for the authenticated user. */
@Injectable()
export class McpServerService {
    private readonly logger = new Logger(McpServerService.name);

    constructor(
        private readonly api: McpApiClientService,
        private readonly organizations: McpOrganizationContextService,
    ) {}

    /**
     * Tools of a connection. One authorized through an organization's trusted identity provider
     * (Enterprise Managed Authorization) is limited to that organization.
     */
    toolsFor(auth: Pick<McpAuthContext, 'restrictedOrganizationId'>): McpToolDefinition[] {
        if (!auth.restrictedOrganizationId) return MCP_TOOLS;
        return MCP_TOOLS.filter((tool) => !CROSS_ORGANIZATION_TOOLS.has(tool.name));
    }

    /** Every tool a user sees, including the organization-switching tools, for display in the app. */
    toolSummaries() {
        const organizationTools = [
            { name: 'get_active_organization', title: 'Get active organization', scope: 'user', read_only: true, destructive: false },
            { name: 'set_active_organization', title: 'Switch organization', scope: 'user', read_only: false, destructive: false },
        ];
        return [...organizationTools, ...MCP_TOOLS.map((t) => ({ name: t.name, title: t.title, scope: t.scope, read_only: !!t.readOnly, destructive: !!t.destructive }))];
    }

    createServer(auth: McpAuthContext): McpServer {
        const server = new McpServer({ name: MCP_SERVER_NAME, version: MCP_SERVER_VERSION }, { instructions: SERVER_INSTRUCTIONS });
        this.registerOrganizationTools(server, auth);

        for (const tool of this.toolsFor(auth)) {
            const inputSchema = { ...(tool.input ?? {}) };
            if (tool.scope === 'org') {
                inputSchema[ORGANIZATION_ID_ARG] = z.string().uuid().optional().describe('Organization to act in for this call only; defaults to the active organization (see set_active_organization)');
            }
            server.registerTool(
                tool.name,
                {
                    title: tool.title,
                    description: tool.description,
                    inputSchema,
                    annotations: {
                        title: tool.title,
                        readOnlyHint: !!tool.readOnly,
                        destructiveHint: !!tool.destructive,
                        idempotentHint: tool.method === 'GET' || tool.method === 'PUT' || tool.method === 'DELETE',
                        openWorldHint: false,
                    },
                },
                async (args: Record<string, unknown>) => this.execute(tool, auth, args ?? {}),
            );
        }
        return server;
    }

    /** Tools to see and switch the organization that organization-scoped tools act in. */
    private registerOrganizationTools(server: McpServer, auth: McpAuthContext) {
        server.registerTool(
            'get_active_organization',
            {
                title: 'Get active organization',
                description: 'The organization that organization-scoped tools currently act in, how it was chosen, and every organization the user can switch to (with their role).',
                inputSchema: {},
                annotations: { title: 'Get active organization', readOnlyHint: true, openWorldHint: false },
            },
            async () => {
                const { organization, source, organizations } = await this.organizations.active(auth);
                return jsonResult({ active_organization: organization, selected_by: source, organizations });
            },
        );
        server.registerTool(
            'set_active_organization',
            {
                title: 'Switch organization',
                description:
                    'Switch the organization that organization-scoped tools act in (by name, slug or id; partial names work when unambiguous). ' +
                    'Remembered for this assistant until changed. To query another organization for a single call, pass organization_id to that tool instead.',
                inputSchema: { organization: z.string().min(1).max(200).describe('Organization name, slug or id') },
                annotations: { title: 'Switch organization', readOnlyHint: false, idempotentHint: true, openWorldHint: false },
            },
            async ({ organization }: { organization: string }) => {
                const result = await this.organizations.select(auth, organization);
                if ('error' in result) return { isError: true, content: [{ type: 'text', text: `${result.error}\nYour organizations: ${JSON.stringify(result.organizations)}` }] };
                return jsonResult({ active_organization: result.organization, message: `Now working in ${result.organization.name} (role ${result.organization.role}).` });
            },
        );
    }

    private async execute(tool: McpToolDefinition, auth: McpAuthContext, rawArgs: Record<string, unknown>): Promise<CallToolResult> {
        try {
            const args = { ...rawArgs };
            let organizationId: string | undefined;
            if (tool.scope === 'org') {
                const explicitId = args[ORGANIZATION_ID_ARG] as string | undefined;
                if (explicitId && auth.restrictedOrganizationId && explicitId !== auth.restrictedOrganizationId) {
                    return errorResult('This connection was authorized through your organization\'s identity provider and can only act in that organization.');
                }
                organizationId = await this.organizations.resolve(auth, explicitId);
                delete args[ORGANIZATION_ID_ARG];
                if (!organizationId) return errorResult('You are not a member of any organization. Create one with create_organization or accept an invitation first.');
            }

            const path = tool.path.replace(/:([A-Za-z_]+)/g, (_, name: string) => {
                const value = args[name];
                delete args[name];
                if (value === undefined || value === null || value === '') throw new Error(`Missing required argument "${name}"`);
                return encodeURIComponent(String(value));
            });

            let file: { field: string; content: Buffer; filename: string; mimeType: string } | undefined;
            if (tool.upload) {
                const { field, base64Arg, filenameArg, mimeTypeArg } = tool.upload;
                file = {
                    field,
                    content: Buffer.from(String(args[base64Arg] ?? ''), 'base64'),
                    filename: String(args[filenameArg]),
                    mimeType: String(args[mimeTypeArg] ?? 'application/octet-stream'),
                };
                delete args[base64Arg];
                delete args[filenameArg];
                delete args[mimeTypeArg];
                if (!file.content.length) return errorResult('content_base64 is empty or not valid base64');
            }

            const query: Record<string, unknown> = {};
            let body: Record<string, unknown> | undefined;
            const sendsBody = tool.method !== 'GET' && tool.method !== 'DELETE';
            for (const [key, value] of Object.entries(args)) {
                if (value === undefined) continue;
                if (!sendsBody || tool.query?.includes(key)) query[key] = value;
                else (body ??= {})[key] = value;
            }
            if (sendsBody && !file && body === undefined) body = {};
            if (tool.bodyFrom) body = args[tool.bodyFrom] as Record<string, unknown>;

            const result = await this.api.request(auth, { method: tool.method, path, query, body, organizationId, file });
            return toToolResult(result);
        } catch (error) {
            this.logger.warn(`Tool ${tool.name} failed: ${error?.message}`);
            return errorResult(error?.message ?? 'Tool execution failed');
        }
    }

}

const jsonResult = (value: unknown): CallToolResult => ({ content: [{ type: 'text', text: JSON.stringify(value, null, 2) }] });

const errorResult = (message: string): CallToolResult => ({ isError: true, content: [{ type: 'text', text: message }] });

const truncate = (text: string): string =>
    text.length <= MCP_MAX_RESPONSE_CHARS ? text : `${text.slice(0, MCP_MAX_RESPONSE_CHARS)}\n…[truncated ${text.length - MCP_MAX_RESPONSE_CHARS} characters; narrow the query or use pagination]`;

/** Maps an API response to an MCP tool result: JSON/text inline, binary files as embedded resources, HTTP errors as tool errors. */
const toToolResult = (result: McpApiResult): CallToolResult => {
    if (!result.ok) {
        const body = result.body as { message?: unknown; code?: string; errors?: unknown } | string | null;
        const message = typeof body === 'string' ? body : Array.isArray(body?.message) ? body.message.join('; ') : (body?.message ?? 'Request failed');
        const details = typeof body === 'object' && body ? { code: body.code, errors: body.errors } : undefined;
        const hint = result.status === 429 ? ' (rate limited, retry shortly)' : '';
        const text = `HTTP ${result.status}: ${String(message)}${hint}${details?.code || details?.errors ? `\n${JSON.stringify(details)}` : ''}`;
        return errorResult(text);
    }

    if (result.binary) {
        if (result.binary.length > MCP_MAX_BINARY_BYTES) return errorResult(`File too large to return inline (${result.binary.length} bytes)`);
        const name = result.filename ?? 'file';
        return {
            content: [
                { type: 'text', text: `File ${name} (${result.contentType}, ${result.binary.length} bytes), embedded below as base64.` },
                { type: 'resource', resource: { uri: `file:///${encodeURIComponent(name)}`, mimeType: result.contentType || 'application/octet-stream', blob: result.binary.toString('base64') } },
            ],
        };
    }

    if (result.body === null || result.body === undefined || result.body === '') return { content: [{ type: 'text', text: `OK (HTTP ${result.status})` }] };
    const text = typeof result.body === 'string' ? result.body : JSON.stringify(result.body, null, 2);
    const content: CallToolResult['content'] = [{ type: 'text', text: truncate(text) }];
    return { content };
};
