import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { paginate, skipTake } from '@/shared/utils/pagination/pagination.utils';
import { AuditActions, AuditService } from '@/modules/audit/audit.service';
import { AiQuotaService } from '@/modules/ai/ai-quota.service';
import type { AiUsageLogQueryType, UpdateAiLimitsType } from './dto/ai-usage-query.schema';

/** `organizationId` set → tenant-scoped (organization AI usage page); unset → platform-wide (admin). */
export interface AiUsageScope {
    organizationId?: string;
}

type LogFilters = Omit<AiUsageLogQueryType, 'page' | 'limit' | 'order_by' | 'order'>;

const DAY_MS = 86_400_000;
const EXPORT_MAX_ROWS = 50_000;
const UTF8_BOM = String.fromCharCode(0xfeff);
const TOP_N = 20;

const round = (v: number, digits = 4) => Math.round(v * 10 ** digits) / 10 ** digits;
const dayStart = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const LOG_SELECT = {
    id: true,
    created_at: true,
    feature: true,
    model: true,
    prompt_version: true,
    input_tokens: true,
    output_tokens: true,
    cost: true,
    cached: true,
    success: true,
    blocked: true,
    latency_ms: true,
    error: true,
    organization: { select: { id: true, name: true } },
    user: { select: { id: true, email: true, full_name: true } },
} satisfies Prisma.AiUsageLogSelect;

type LogRow = Prisma.AiUsageLogGetPayload<{ select: typeof LOG_SELECT }>;

/** Single status per call, derived from the stored flags (blocked > cached > failed > success). */
export const usageStatus = (r: { cached: boolean; success: boolean; blocked: boolean }) => (r.blocked ? 'blocked' : r.cached ? 'cached' : r.success ? 'success' : 'failed');

interface DailyRow {
    day: string;
    calls: number;
    cost: number;
    cached: number;
    failed: number;
    blocked: number;
    input_tokens: number;
    output_tokens: number;
}

/**
 * AI usage reporting over `ai_usage_logs`: aggregate report, filterable per-call log,
 * CSV export, filter facets and per-organization monthly limits.
 */
@Injectable()
export class AiUsageService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly quota: AiQuotaService,
        private readonly audit: AuditService,
    ) {}

    // ── Report ──────────────────────────────────────────────────────────────

    async report(scope: AiUsageScope, days: number) {
        const since = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate()) - (days - 1) * DAY_MS);
        const where: Prisma.AiUsageLogWhereInput = { created_at: { gte: since }, ...(scope.organizationId && { organization_id: scope.organizationId }) };
        const orgFilter = scope.organizationId ? Prisma.sql`AND organization_id = ${scope.organizationId}` : Prisma.empty;

        const [daily, latency, byFeature, byModel, byOrg, byUser, quota] = await Promise.all([
            this.prisma.$queryRaw<DailyRow[]>`
                SELECT to_char(date_trunc('day', created_at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS day,
                       count(*)::int AS calls,
                       coalesce(sum(cost), 0)::float AS cost,
                       (count(*) FILTER (WHERE cached))::int AS cached,
                       (count(*) FILTER (WHERE NOT success AND NOT blocked))::int AS failed,
                       (count(*) FILTER (WHERE blocked))::int AS blocked,
                       coalesce(sum(input_tokens), 0)::int AS input_tokens,
                       coalesce(sum(output_tokens), 0)::int AS output_tokens
                FROM ai_usage_logs
                WHERE created_at >= ${since} ${orgFilter}
                GROUP BY 1 ORDER BY 1`,
            this.prisma.aiUsageLog.aggregate({ where: { ...where, cached: false, success: true }, _avg: { latency_ms: true } }),
            this.prisma.aiUsageLog.groupBy({
                by: ['feature'],
                where,
                _count: true,
                _sum: { cost: true, input_tokens: true, output_tokens: true },
                _avg: { latency_ms: true },
                orderBy: { _sum: { cost: 'desc' } },
            }),
            this.prisma.aiUsageLog.groupBy({ by: ['model'], where, _count: true, _sum: { cost: true, input_tokens: true, output_tokens: true }, orderBy: { _sum: { cost: 'desc' } } }),
            scope.organizationId
                ? Promise.resolve([])
                : this.prisma.aiUsageLog.groupBy({ by: ['organization_id'], where: { ...where, organization_id: { not: null } }, _count: true, _sum: { cost: true }, orderBy: { _sum: { cost: 'desc' } }, take: TOP_N }),
            this.prisma.aiUsageLog.groupBy({ by: ['user_id'], where: { ...where, user_id: { not: null } }, _count: true, _sum: { cost: true }, orderBy: { _sum: { cost: 'desc' } }, take: TOP_N }),
            scope.organizationId ? this.quota.getStatus(scope.organizationId, true) : Promise.resolve(null),
        ]);

        const [orgs, users] = await Promise.all([
            byOrg.length ? this.prisma.organization.findMany({ where: { id: { in: byOrg.map((o) => o.organization_id!) } }, select: { id: true, name: true } }) : [],
            byUser.length ? this.prisma.user.findMany({ where: { id: { in: byUser.map((u) => u.user_id!) } }, select: { id: true, email: true, full_name: true } }) : [],
        ]);

        const totals = daily.reduce(
            (t, d) => ({
                calls: t.calls + d.calls,
                cost: t.cost + d.cost,
                cached: t.cached + d.cached,
                failed: t.failed + d.failed,
                blocked: t.blocked + d.blocked,
                input_tokens: t.input_tokens + d.input_tokens,
                output_tokens: t.output_tokens + d.output_tokens,
            }),
            { calls: 0, cost: 0, cached: 0, failed: 0, blocked: 0, input_tokens: 0, output_tokens: 0 },
        );

        return {
            days,
            since: since.toISOString(),
            totals: { ...totals, cost: round(totals.cost), avg_latency_ms: latency._avg.latency_ms === null ? null : Math.round(latency._avg.latency_ms) },
            daily: daily.map((d) => ({ ...d, cost: round(d.cost) })),
            by_feature: byFeature.map((f) => ({
                feature: f.feature,
                calls: f._count,
                cost: round(f._sum.cost ?? 0),
                input_tokens: f._sum.input_tokens ?? 0,
                output_tokens: f._sum.output_tokens ?? 0,
                avg_latency_ms: f._avg.latency_ms === null ? null : Math.round(f._avg.latency_ms),
            })),
            by_model: byModel.map((m) => ({ model: m.model, calls: m._count, cost: round(m._sum.cost ?? 0), input_tokens: m._sum.input_tokens ?? 0, output_tokens: m._sum.output_tokens ?? 0 })),
            by_organization: byOrg.map((o) => ({ organization: orgs.find((x) => x.id === o.organization_id) ?? { id: o.organization_id, name: 'Deleted organization' }, calls: o._count, cost: round(o._sum.cost ?? 0) })),
            by_user: byUser.map((u) => ({ user: users.find((x) => x.id === u.user_id) ?? { id: u.user_id, email: 'Deleted user', full_name: null }, calls: u._count, cost: round(u._sum.cost ?? 0) })),
            quota,
        };
    }

    // ── Per-call log ────────────────────────────────────────────────────────

    async logs(scope: AiUsageScope, q: AiUsageLogQueryType) {
        const where = this.where(scope, q);
        const [rows, total] = await Promise.all([
            this.prisma.aiUsageLog.findMany({ where, select: LOG_SELECT, orderBy: [{ [q.order_by]: q.order }, { id: 'desc' }], ...skipTake(q.page, q.limit) }),
            this.prisma.aiUsageLog.count({ where }),
        ]);
        return paginate(rows.map((r) => this.present(r)), total, q.page, q.limit);
    }

    async log(scope: AiUsageScope, id: string) {
        const row = await this.prisma.aiUsageLog.findFirst({ where: { id, ...(scope.organizationId && { organization_id: scope.organizationId }) }, select: LOG_SELECT });
        if (!row) throw new NotFoundException('Usage record not found');
        return this.present(row);
    }

    /** CSV of the filtered log (newest first, capped). */
    async exportCsv(scope: AiUsageScope, q: LogFilters): Promise<{ filename: string; csv: string; truncated: boolean }> {
        const where = this.where(scope, q);
        const rows = await this.prisma.aiUsageLog.findMany({ where, select: LOG_SELECT, orderBy: [{ created_at: 'desc' }, { id: 'desc' }], take: EXPORT_MAX_ROWS + 1 });
        const truncated = rows.length > EXPORT_MAX_ROWS;
        const header = ['timestamp_utc', 'organization', 'user_email', 'feature', 'model', 'prompt_version', 'status', 'input_tokens', 'output_tokens', 'cost_usd', 'latency_ms', 'error'];
        const lines = rows.slice(0, EXPORT_MAX_ROWS).map((r) =>
            [
                r.created_at.toISOString(),
                r.organization?.name ?? '',
                r.user?.email ?? '',
                r.feature,
                r.model,
                r.prompt_version ?? '',
                usageStatus(r),
                r.input_tokens,
                r.output_tokens,
                r.cost.toFixed(6),
                r.latency_ms ?? '',
                r.error ?? '',
            ]
                .map(csvCell)
                .join(','),
        );
        const stamp = new Date().toISOString().slice(0, 10);
        // BOM so spreadsheet apps read UTF-8 (Greek organization names) correctly.
        return { filename: `ai-usage-${stamp}.csv`, csv: UTF8_BOM + [header.join(','), ...lines].join('\r\n') + '\r\n', truncated };
    }

    /** Values available for the table's filter dropdowns within the scope (last 365 days). */
    async facets(scope: AiUsageScope) {
        const where: Prisma.AiUsageLogWhereInput = { created_at: { gte: new Date(Date.now() - 365 * DAY_MS) }, ...(scope.organizationId && { organization_id: scope.organizationId }) };
        const [features, models, orgIds, userIds] = await Promise.all([
            this.prisma.aiUsageLog.groupBy({ by: ['feature'], where, orderBy: { feature: 'asc' } }),
            this.prisma.aiUsageLog.groupBy({ by: ['model'], where, orderBy: { model: 'asc' } }),
            scope.organizationId ? Promise.resolve([]) : this.prisma.aiUsageLog.groupBy({ by: ['organization_id'], where: { ...where, organization_id: { not: null } } }),
            this.prisma.aiUsageLog.groupBy({ by: ['user_id'], where: { ...where, user_id: { not: null } } }),
        ]);
        const [organizations, users] = await Promise.all([
            orgIds.length ? this.prisma.organization.findMany({ where: { id: { in: orgIds.map((o) => o.organization_id!) } }, select: { id: true, name: true }, orderBy: { name: 'asc' } }) : [],
            userIds.length ? this.prisma.user.findMany({ where: { id: { in: userIds.map((u) => u.user_id!) } }, select: { id: true, email: true, full_name: true }, orderBy: { email: 'asc' } }) : [],
        ]);
        return { features: features.map((f) => f.feature), models: models.map((m) => m.model), organizations, users };
    }

    // ── Limits ──────────────────────────────────────────────────────────────

    async quotaStatus(organizationId: string) {
        return this.quota.getStatus(organizationId);
    }

    async updateLimits(organizationId: string, dto: UpdateAiLimitsType, actorId: string) {
        const before = await this.prisma.organization.findUnique({ where: { id: organizationId }, select: { ai_monthly_budget: true, ai_monthly_call_limit: true } });
        if (!before) throw new NotFoundException('Organization not found');
        await this.prisma.organization.update({
            where: { id: organizationId },
            data: {
                ...(dto.ai_monthly_budget !== undefined && { ai_monthly_budget: dto.ai_monthly_budget }),
                ...(dto.ai_monthly_call_limit !== undefined && { ai_monthly_call_limit: dto.ai_monthly_call_limit }),
            },
        });
        this.audit.log({ action: AuditActions.AI_LIMITS_UPDATED, organizationId, userId: actorId, entityType: 'organization', entityId: organizationId, metadata: { before, after: dto } });
        return (await this.quota.recordUsage(organizationId)) ?? this.quota.getStatus(organizationId, true);
    }

    // ── Helpers ─────────────────────────────────────────────────────────────

    private where(scope: AiUsageScope, q: LogFilters): Prisma.AiUsageLogWhereInput {
        const and: Prisma.AiUsageLogWhereInput[] = [];
        const organizationId = scope.organizationId ?? q.organization_id;
        if (organizationId) and.push({ organization_id: organizationId });
        if (q.user_id) and.push({ user_id: q.user_id });
        if (q.feature?.length) and.push({ feature: { in: q.feature } });
        if (q.model?.length) and.push({ model: { in: q.model } });
        if (q.from || q.to) {
            and.push({ created_at: { ...(q.from && { gte: dayStart(q.from) }), ...(q.to && { lt: new Date(dayStart(q.to).getTime() + DAY_MS) }) } });
        }
        switch (q.status) {
            case 'blocked':
                and.push({ blocked: true });
                break;
            case 'cached':
                and.push({ cached: true });
                break;
            case 'failed':
                and.push({ success: false, blocked: false });
                break;
            case 'success':
                and.push({ success: true, cached: false });
                break;
        }
        if (q.search) {
            const contains = { contains: q.search, mode: 'insensitive' as const };
            and.push({
                OR: [
                    { feature: contains },
                    { model: contains },
                    { error: contains },
                    { user: { email: contains } },
                    { user: { full_name: contains } },
                    ...(scope.organizationId ? [] : [{ organization: { name: contains } }]),
                ],
            });
        }
        return and.length ? { AND: and } : {};
    }

    private present(r: LogRow) {
        return { ...r, status: usageStatus(r), total_tokens: r.input_tokens + r.output_tokens };
    }
}

/** RFC 4180 cell; also neutralises spreadsheet formula injection (=, +, -, @ prefixes). */
const csvCell = (value: string | number) => {
    let s = String(value);
    if (/^[=+\-@\t\r]/.test(s) && typeof value === 'string') s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
