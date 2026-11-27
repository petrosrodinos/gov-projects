import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { NotificationType, OrgRole, Prisma } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { RedisService } from '@/core/databases/redis/redis.service';

/** Percentages of a monthly limit at which organization owners/admins are alerted. */
export const AI_QUOTA_ALERT_THRESHOLDS = [80, 100] as const;

const STATUS_CACHE_TTL_SECONDS = 60;
const ALERT_DEDUPE_TTL_SECONDS = 35 * 24 * 3600;

export interface AiQuotaStatus {
    /** Calendar month (UTC) the limits apply to, e.g. "2026-11". */
    month: string;
    period_start: string;
    period_end: string;
    /** Spend (USD) and billable calls (non-cached, not blocked) so far this month. */
    cost: number;
    calls: number;
    budget: number | null;
    call_limit: number | null;
    cost_pct: number | null;
    calls_pct: number | null;
    /** Highest usage share across the configured limits (null when unlimited). */
    usage_pct: number | null;
    warning: boolean;
    exceeded: boolean;
}

export const monthKey = (d = new Date()) => d.toISOString().slice(0, 7);
const monthStart = (d = new Date()) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
const nextMonthStart = (d = new Date()) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
const pct = (used: number, limit: number | null) => (limit === null ? null : limit <= 0 ? 100 : Math.round((used / limit) * 1000) / 10);

/**
 * Monthly AI cost control per organization (spec §67). Limits are optional (null = unlimited);
 * enforcement happens before any provider call, cached responses stay free and allowed.
 * Month-to-date usage is cached briefly so the check adds no per-call database round trip.
 */
@Injectable()
export class AiQuotaService {
    private readonly logger = new Logger(AiQuotaService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly redis: RedisService,
    ) {}

    private cacheKey(organizationId: string) {
        return `ai-quota:${organizationId}:${monthKey()}`;
    }

    async getStatus(organizationId: string, fresh = false): Promise<AiQuotaStatus> {
        if (fresh) await this.redis.del(this.cacheKey(organizationId));
        return this.redis.remember(this.cacheKey(organizationId), STATUS_CACHE_TTL_SECONDS, () => this.compute(organizationId));
    }

    /** Throws 429 when the organization has reached a monthly limit. */
    async assertWithinLimits(organizationId: string): Promise<void> {
        const status = await this.getStatus(organizationId);
        if (!status.exceeded) return;
        // A limit can be reached without a billable call (e.g. lowered by an admin) — alert here too (deduplicated).
        void this.alertThresholds(organizationId, status);
        throw new HttpException(
            {
                message: `Your organization has reached its monthly AI limit (${this.describeLimit(status)}). AI features resume on ${status.period_end.slice(0, 10)} or when an administrator raises the limit.`,
                code: 'ai_limit_reached',
            },
            HttpStatus.TOO_MANY_REQUESTS,
        );
    }

    /**
     * Refreshes the cached status and raises any due threshold alerts. Called after each billable
     * usage row and after limits change.
     */
    async recordUsage(organizationId: string): Promise<AiQuotaStatus | null> {
        try {
            const status = await this.getStatus(organizationId, true);
            await this.alertThresholds(organizationId, status);
            return status;
        } catch (error) {
            this.logger.warn(`AI quota refresh failed for ${organizationId}: ${error.message}`);
            return null;
        }
    }

    private async alertThresholds(organizationId: string, status: AiQuotaStatus) {
        if (status.usage_pct === null) return;
        try {
            for (const threshold of AI_QUOTA_ALERT_THRESHOLDS) {
                if (status.usage_pct >= threshold) await this.alertOnce(organizationId, status, threshold);
            }
        } catch (error) {
            this.logger.warn(`AI quota alert failed for ${organizationId}: ${error.message}`);
        }
    }

    async invalidate(organizationId: string): Promise<void> {
        await this.redis.del(this.cacheKey(organizationId));
    }

    private async compute(organizationId: string): Promise<AiQuotaStatus> {
        const start = monthStart();
        const end = nextMonthStart();
        const [org, usage] = await Promise.all([
            this.prisma.organization.findUnique({ where: { id: organizationId }, select: { ai_monthly_budget: true, ai_monthly_call_limit: true } }),
            this.prisma.aiUsageLog.aggregate({
                where: { organization_id: organizationId, created_at: { gte: start, lt: end }, cached: false, blocked: false },
                _sum: { cost: true },
                _count: true,
            }),
        ]);
        const cost = Math.round((usage._sum.cost ?? 0) * 10_000) / 10_000;
        const calls = usage._count;
        const budget = org?.ai_monthly_budget ?? null;
        const callLimit = org?.ai_monthly_call_limit ?? null;
        const costPct = pct(cost, budget);
        const callsPct = pct(calls, callLimit);
        const shares = [costPct, callsPct].filter((v): v is number => v !== null);
        const usagePct = shares.length ? Math.max(...shares) : null;
        return {
            month: monthKey(start),
            period_start: start.toISOString(),
            period_end: end.toISOString(),
            cost,
            calls,
            budget,
            call_limit: callLimit,
            cost_pct: costPct,
            calls_pct: callsPct,
            usage_pct: usagePct,
            warning: usagePct !== null && usagePct >= AI_QUOTA_ALERT_THRESHOLDS[0],
            exceeded: (budget !== null && cost >= budget) || (callLimit !== null && calls >= callLimit),
        };
    }

    private describeLimit(status: AiQuotaStatus) {
        const parts: string[] = [];
        if (status.budget !== null && status.cost >= status.budget) parts.push(`$${status.budget.toFixed(2)} budget`);
        if (status.call_limit !== null && status.calls >= status.call_limit) parts.push(`${status.call_limit} calls`);
        return parts.join(', ');
    }

    /** One in-app alert per organization, month and threshold, to every owner/admin. */
    private async alertOnce(organizationId: string, status: AiQuotaStatus, threshold: number) {
        const dedupeKey = `ai-quota-alert:${organizationId}:${status.month}:${threshold}`;
        if (await this.redis.get(dedupeKey)) return;
        await this.redis.set(dedupeKey, 1, ALERT_DEDUPE_TTL_SECONDS);

        const groupKey = `ai_quota:${status.month}:${threshold}`;
        const admins = await this.prisma.membership.findMany({ where: { organization_id: organizationId, role: { in: [OrgRole.OWNER, OrgRole.ADMIN] } }, select: { user_id: true } });
        const alreadySent = await this.prisma.notification.findMany({ where: { organization_id: organizationId, group_key: groupKey }, select: { user_id: true } });
        const sent = new Set(alreadySent.map((n) => n.user_id));
        const recipients = admins.filter((a) => !sent.has(a.user_id));
        if (!recipients.length) return;

        const reached = threshold >= 100;
        const title = reached ? 'Monthly AI limit reached' : `AI usage at ${threshold}% of the monthly limit`;
        const body = reached
            ? `AI features are paused until ${status.period_end.slice(0, 10)}. Spend so far: $${status.cost.toFixed(2)} · ${status.calls} calls. A platform administrator can raise the limit.`
            : `Spend so far this month: $${status.cost.toFixed(2)}${status.budget !== null ? ` of $${status.budget.toFixed(2)}` : ''} · ${status.calls}${status.call_limit !== null ? ` of ${status.call_limit}` : ''} calls.`;
        await this.prisma.notification.createMany({
            data: recipients.map((r) => ({
                organization_id: organizationId,
                user_id: r.user_id,
                type: NotificationType.SYSTEM,
                title,
                body,
                group_key: groupKey,
                data: { kind: 'ai_quota', threshold, month: status.month, url: '/organization/ai-usage' } as Prisma.InputJsonValue,
            })),
        });
    }
}
