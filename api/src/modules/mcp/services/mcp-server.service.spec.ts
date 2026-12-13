// NestJS 12 and the generated Prisma client are ESM-only and cannot be loaded by this project's CommonJS jest setup.
// The mapping logic under test is plain code, so the framework/DB edges are replaced with minimal stand-ins.
jest.mock('@nestjs/common', () => ({
    Injectable: () => () => undefined,
    Logger: class {
        warn() {}
        debug() {}
        error() {}
    },
}));
jest.mock('@/core/databases/prisma/prisma.service', () => ({ PrismaService: class {} }));
jest.mock('@/core/databases/redis/redis.service', () => ({ RedisService: class {} }));
jest.mock('./mcp-api-client.service', () => ({ McpApiClientService: class {} }));
jest.mock('@/modules/ingestion/services/backfill.service', () => ({ BACKFILL_DATASETS: ['notice', 'request', 'auction', 'contract', 'payment'] }));
jest.mock('generated/prisma', () => {
    const e = (...values: string[]) => Object.fromEntries(values.map((v) => [v, v]));
    return {
        AuthRole: e('USER', 'ADMIN', 'SUPER_ADMIN', 'SUPPORT'),
        OrgRole: e('OWNER', 'ADMIN', 'MEMBER', 'VIEWER'),
        Language: e('el', 'en'),
        ProcurementStatus: e('UPCOMING', 'ACTIVE', 'CLOSED', 'AWARDED', 'CONTRACTED', 'PAID', 'CANCELLED', 'HISTORICAL', 'UNKNOWN'),
        ProcurementStage: e('CONSULTATION', 'REQUEST', 'TENDER', 'AWARD', 'CONTRACT', 'PAYMENT'),
        ProcedureType: e('OPEN', 'RESTRICTED', 'NEGOTIATED', 'DIRECT_AWARD', 'OTHER', 'UNKNOWN'),
        ContractType: e('SUPPLIES', 'SERVICES', 'WORKS', 'OTHER', 'UNKNOWN'),
        WorkflowStatus: e('NEW', 'REVIEWING', 'QUALIFIED', 'BID', 'NO_BID'),
        BidDecision: e('BID', 'NO_BID', 'REVIEW'),
        MatchStatus: e('NEW', 'SEEN', 'DISMISSED'),
        NotificationChannel: e('IN_APP', 'EMAIL'),
        NotificationType: e('NEW_MATCH', 'MENTION', 'SYSTEM'),
        ProjectStatus: e('ACTIVE', 'PAUSED', 'ARCHIVED'),
        SearchVisibility: e('PRIVATE', 'ORGANIZATION'),
        ScheduleFrequency: e('NONE', 'DAILY', 'WEEKLY'),
        ConsultationStatus: e('OPEN', 'CLOSED', 'CANCELLED', 'UNKNOWN'),
        CommentKind: e('COMMENT', 'NOTE'),
        ProposalStatus: e('DRAFT', 'IN_REVIEW', 'APPROVED', 'SUBMITTED', 'ARCHIVED'),
        TaskPriority: e('LOW', 'MEDIUM', 'HIGH', 'URGENT'),
        TaskStatus: e('TODO', 'IN_PROGRESS', 'DONE', 'CANCELLED'),
        BackfillDayStatus: e('DONE', 'FAILED'),
        SyncStatus: e('QUEUED', 'RUNNING', 'SUCCEEDED', 'PARTIAL', 'FAILED'),
    };
});

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { McpApiResult, McpAuthContext } from '../interfaces/mcp.interface';
import { MCP_TOOLS } from '../tools';
import { McpServerService } from './mcp-server.service';
import { McpOrganizationContextService } from './mcp-organization-context.service';

const ORG = '11111111-1111-4111-8111-111111111111';
const OPP = '22222222-2222-4222-8222-222222222222';
const ORG2 = '44444444-4444-4444-8444-444444444444';
const MEMBERSHIPS = [
    { role: 'OWNER', organization: { id: ORG, name: 'Acme Engineering', slug: 'acme' } },
    { role: 'VIEWER', organization: { id: ORG2, name: 'Beta Consulting', slug: 'beta' } },
];

const ok = (body: unknown): McpApiResult => ({ ok: true, status: 200, contentType: 'application/json', body });

async function connect(auth: Partial<McpAuthContext> = {}, response: McpApiResult = ok({ done: true }), memberships: unknown[] = MEMBERSHIPS, store = new Map<string, unknown>()) {
    const api = { request: jest.fn().mockResolvedValue(response) };
    const prisma = { membership: { findMany: jest.fn().mockResolvedValue(memberships) } };
    const redis = { get: jest.fn(async (k: string) => store.get(k) ?? null), set: jest.fn(async (k: string, v: unknown) => void store.set(k, v)) };
    const service = new McpServerService(api as any, new McpOrganizationContextService(prisma as any, redis as any));
    const server = service.createServer({ userId: 'u1', role: 'USER', ...auth });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: 'test', version: '1' });
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
    return { client, api, prisma, service, store };
}

const text = (res: any) => res.content.find((c: any) => c.type === 'text')?.text as string;

describe('MCP tool catalog', () => {
    it('has unique, valid tool names', () => {
        const names = MCP_TOOLS.map((t) => t.name);
        expect(new Set(names).size).toBe(names.length);
        for (const name of names) expect(name).toMatch(/^[a-z][a-z0-9_]{2,63}$/);
    });

    it('declares every path parameter as an input', () => {
        for (const tool of MCP_TOOLS) {
            for (const [, param] of tool.path.matchAll(/:([A-Za-z_]+)/g)) expect(Object.keys(tool.input ?? {})).toContain(param);
        }
    });

    it('excludes authentication, password and billing endpoints', () => {
        const paths = MCP_TOOLS.map((t) => `${t.method} ${t.path}`);
        for (const forbidden of ['auth/email/login', 'auth/email/register', 'auth/email/refresh-token', 'auth/forgot-password', 'auth/reset-password', 'DELETE auth/me', 'stripe']) {
            expect(paths.some((p) => p.includes(forbidden))).toBe(false);
        }
        const profile = MCP_TOOLS.find((t) => t.name === 'update_my_profile');
        expect(Object.keys(profile.input)).not.toEqual(expect.arrayContaining(['new_password']));
        expect(Object.keys(profile.input)).not.toContain('current_password');
    });
});

describe('McpServerService', () => {
    it('hides platform-admin tools from regular users', async () => {
        const { client } = await connect({ role: 'USER' });
        const { tools } = await client.listTools();
        expect(tools.some((t) => t.name.startsWith('admin_'))).toBe(false);

        const admin = await connect({ role: 'ADMIN' });
        expect((await admin.client.listTools()).tools.some((t) => t.name === 'admin_get_overview')).toBe(true);
    });

    it('fills path params, sends the rest as body and defaults to the first organization', async () => {
        const { client, api } = await connect();
        await client.callTool({ name: 'update_opportunity_tracking', arguments: { id: OPP, is_saved: true, assignee_id: null } });
        expect(api.request).toHaveBeenCalledWith(expect.anything(), {
            method: 'PATCH',
            path: `opportunities/${OPP}/tracking`,
            query: {},
            body: { is_saved: true, assignee_id: null },
            organizationId: ORG,
            file: undefined,
        });
    });

    it('sends GET arguments as query parameters and honours organization_id and the connection header', async () => {
        const other = ORG2;
        const { client, api } = await connect({ defaultOrganizationId: other });
        await client.callTool({ name: 'search_opportunities', arguments: { cpv: ['72'], limit: 5 } });
        expect(api.request.mock.calls[0][1]).toMatchObject({ method: 'GET', path: 'opportunities', query: { cpv: ['72'], limit: 5 }, organizationId: other });

        await client.callTool({ name: 'search_opportunities', arguments: { organization_id: ORG } });
        expect(api.request.mock.calls[1][1]).toMatchObject({ organizationId: ORG, query: {} });
    });

    it('keeps explicitly listed query arguments out of the POST body', async () => {
        const { client, api } = await connect();
        await client.callTool({ name: 'run_saved_search', arguments: { id: OPP, page: 2, limit: 10 } });
        expect(api.request.mock.calls[0][1]).toMatchObject({ method: 'POST', query: { page: 2, limit: 10 }, body: {} });
    });

    it('decodes base64 uploads into a multipart file', async () => {
        const { client, api } = await connect();
        await client.callTool({ name: 'upload_proposal_attachment', arguments: { id: OPP, filename: 'a.txt', mime_type: 'text/plain', content_base64: Buffer.from('hi').toString('base64') } });
        const req = api.request.mock.calls[0][1];
        expect(req.file).toMatchObject({ field: 'file', filename: 'a.txt', mimeType: 'text/plain' });
        expect(req.file.content.toString()).toBe('hi');
        expect(req.body).toBeUndefined();
    });

    it('returns an actionable error when the user has no organization', async () => {
        const { client, api } = await connect({}, ok({}), []);
        const res: any = await client.callTool({ name: 'list_projects', arguments: {} });
        expect(res.isError).toBe(true);
        expect(text(res)).toContain('create_organization');
        expect(api.request).not.toHaveBeenCalled();
    });

    it('maps API errors to tool errors with status and code', async () => {
        const { client } = await connect({}, { ok: false, status: 403, contentType: 'application/json', body: { message: 'Insufficient organization permissions', code: 'insufficient_role' } });
        const res: any = await client.callTool({ name: 'create_project', arguments: { name: 'X project' } });
        expect(res.isError).toBe(true);
        expect(text(res)).toContain('HTTP 403: Insufficient organization permissions');
        expect(text(res)).toContain('insufficient_role');
    });

    it('rejects invalid arguments before calling the API', async () => {
        const { client, api } = await connect();
        const res: any = await client.callTool({ name: 'get_opportunity', arguments: { id: 'not-a-uuid' } });
        expect(res.isError).toBe(true);
        expect(api.request).not.toHaveBeenCalled();
    });

    it('embeds binary responses as resources', async () => {
        const { client } = await connect({}, { ok: true, status: 200, contentType: 'application/pdf', body: null, binary: Buffer.from('%PDF'), filename: 'p.pdf' });
        const res: any = await client.callTool({ name: 'export_proposal', arguments: { id: OPP, format: 'pdf' } });
        const resource = res.content.find((c: any) => c.type === 'resource').resource;
        expect(resource).toMatchObject({ mimeType: 'application/pdf' });
        expect(Buffer.from(resource.blob, 'base64').toString()).toBe('%PDF');
    });

    it('switches the active organization by name and remembers it per client', async () => {
        const store = new Map<string, unknown>();
        const { client, api } = await connect({ clientKey: 'claude' }, ok({}), MEMBERSHIPS, store);
        const before: any = await client.callTool({ name: 'get_active_organization', arguments: {} });
        expect(JSON.parse(text(before))).toMatchObject({ active_organization: { id: ORG }, selected_by: 'first_membership' });

        const switched: any = await client.callTool({ name: 'set_active_organization', arguments: { organization: 'beta' } });
        expect(switched.isError).toBeFalsy();
        await client.callTool({ name: 'list_projects', arguments: {} });
        expect(api.request.mock.calls[0][1].organizationId).toBe(ORG2);

        // A new connection from the same client keeps the selection; another client does not.
        const again = await connect({ clientKey: 'claude' }, ok({}), MEMBERSHIPS, store);
        await again.client.callTool({ name: 'list_projects', arguments: {} });
        expect(again.api.request.mock.calls[0][1].organizationId).toBe(ORG2);
        const other = await connect({ clientKey: 'cursor' }, ok({}), MEMBERSHIPS, store);
        await other.client.callTool({ name: 'list_projects', arguments: {} });
        expect(other.api.request.mock.calls[0][1].organizationId).toBe(ORG);
    });

    it('lets one call target another organization without switching', async () => {
        const { client, api } = await connect();
        await client.callTool({ name: 'get_dashboard', arguments: { organization_id: ORG2 } });
        await client.callTool({ name: 'get_dashboard', arguments: {} });
        expect(api.request.mock.calls.map((c) => c[1].organizationId)).toEqual([ORG2, ORG]);
    });

    it('refuses to switch to an organization the user does not belong to', async () => {
        const { client } = await connect();
        const res: any = await client.callTool({ name: 'set_active_organization', arguments: { organization: 'Gamma' } });
        expect(res.isError).toBe(true);
        expect(text(res)).toContain('not a member');
        expect(text(res)).toContain('Acme Engineering');
    });
});
