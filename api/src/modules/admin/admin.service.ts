import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { AuthRole, Prisma, SyncStatus } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { RedisService } from '@/core/databases/redis/redis.service';
import { Queues } from '@/core/queues/queues.constants';
import { paginate, skipTake } from '@/shared/utils/pagination/pagination.utils';
import { round } from '@/shared/utils/text/stats.utils';
import { SyncService } from '@/modules/ingestion/services/sync.service';
import { SourceHealthService } from '@/modules/ingestion/services/source-health.service';
import { SourceRegistryService } from '@/modules/ingestion/services/source-registry.service';
import { SourceHttpClient } from '@/integrations/procurement/http/source-http.client';
import { KimdisAdapter } from '@/integrations/procurement/adapters/kimdis/kimdis.adapter';
import { ConsultationsAdapter } from '@/integrations/procurement/adapters/consultations/consultations.adapter';
import { EsidisServicesAdapter, EsidisWorksAdapter } from '@/integrations/procurement/adapters/esidis/esidis.adapter';
import { CpvAdapter } from '@/integrations/procurement/adapters/cpv/cpv.adapter';
import { TechSpecsAdapter } from '@/integrations/procurement/adapters/tech-specs/tech-specs.adapter';
import { SourceCode } from '@/integrations/procurement/interfaces/procurement-source.interface';
import { userAuthCacheKey } from '@/modules/auth/strategies/jwt.strategy';
import { AccountDeletionService } from '@/modules/auth/services/account-deletion.service';
import { GcsService } from '@/integrations/storage/gcs/services/gcs.service';
import { membershipCacheKey } from '@/shared/guards/org.guard';
import { AuditActions, AuditService } from '@/modules/audit/audit.service';
import type { AdminListQueryType, ErrorQueryType, SyncJobQueryType, UpdateUserType } from './dto/admin-query.schema';

const DAY_MS = 86_400_000;

/** Platform administration (spec §45–46): tenants, users, sources, sync, errors, AI usage, health. */
@Injectable()
export class AdminService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly redis: RedisService,
        private readonly sync: SyncService,
        private readonly health: SourceHealthService,
        private readonly registry: SourceRegistryService,
        private readonly http: SourceHttpClient,
        private readonly audit: AuditService,
        private readonly accountDeletion: AccountDeletionService,
        private readonly gcs: GcsService,
        private readonly kimdis: KimdisAdapter,
        private readonly consultations: ConsultationsAdapter,
        private readonly esidisServices: EsidisServicesAdapter,
        private readonly esidisWorks: EsidisWorksAdapter,
        private readonly cpv: CpvAdapter,
        private readonly techSpecs: TechSpecsAdapter,
        @InjectQueue(Queues.SYNC) private readonly syncQueue: Queue,
        @InjectQueue(Queues.MATCHING) private readonly matchingQueue: Queue,
        @InjectQueue(Queues.DOCUMENTS) private readonly documentsQueue: Queue,
        @InjectQueue(Queues.NOTIFICATIONS) private readonly notificationsQueue: Queue,
        @InjectQueue(Queues.AI) private readonly aiQueue: Queue,
    ) {}

    async overview() {
        const since = new Date(Date.now() - 30 * DAY_MS);
        const [organizations, users, activeUsers, opportunities, active, consultations, awards, contracts, payments, cpvs, documents, failedJobs, aiAgg, notifications, sources] = await Promise.all([
            this.prisma.organization.count(),
            this.prisma.user.count(),
            this.prisma.user.count({ where: { last_login_at: { gte: since } } }),
            this.prisma.opportunity.count(),
            this.prisma.opportunity.count({ where: { status: 'ACTIVE' } }),
            this.prisma.consultation.count(),
            this.prisma.award.count(),
            this.prisma.contract.count(),
            this.prisma.payment.count(),
            this.prisma.cpv.count(),
            this.prisma.procurementDocument.count(),
            this.prisma.syncJob.count({ where: { status: SyncStatus.FAILED, created_at: { gte: new Date(Date.now() - 7 * DAY_MS) } } }),
            this.prisma.aiUsageLog.aggregate({ where: { created_at: { gte: since } }, _sum: { cost: true, input_tokens: true, output_tokens: true }, _count: true }),
            this.prisma.notification.count({ where: { created_at: { gte: since } } }),
            this.prisma.procurementSource.findMany({ select: { code: true, name: true, health: true, last_success_at: true } }),
        ]);
        return {
            tenants: { organizations, users, active_users_30d: activeUsers },
            data_volume: { opportunities, active_opportunities: active, consultations, awards, contracts, payments, cpvs, documents },
            sync: { failed_jobs_7d: failedJobs, sources },
            ai_usage_30d: { calls: aiAgg._count, cost_usd: round(aiAgg._sum.cost ?? 0, 4), input_tokens: aiAgg._sum.input_tokens ?? 0, output_tokens: aiAgg._sum.output_tokens ?? 0 },
            notifications_30d: notifications,
            system: await this.systemHealth(),
        };
    }

    async organizations(q: AdminListQueryType) {
        const where: Prisma.OrganizationWhereInput = q.search ? { name: { contains: q.search, mode: 'insensitive' } } : {};
        const [items, total] = await Promise.all([
            this.prisma.organization.findMany({
                where,
                orderBy: { created_at: 'desc' },
                ...skipTake(q.page, q.limit),
                select: { id: true, name: true, slug: true, country_code: true, created_at: true, ai_monthly_budget: true, ai_monthly_call_limit: true, _count: { select: { memberships: true, projects: true, proposals: true } } },
            }),
            this.prisma.organization.count({ where }),
        ]);
        // Month-to-date billable AI usage for the listed organizations (limits apply per calendar month, UTC).
        const now = new Date();
        const usage = items.length
            ? await this.prisma.aiUsageLog.groupBy({
                  by: ['organization_id'],
                  where: { organization_id: { in: items.map((o) => o.id) }, created_at: { gte: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)) }, cached: false, blocked: false },
                  _count: true,
                  _sum: { cost: true },
              })
            : [];
        const byOrg = new Map(usage.map((u) => [u.organization_id, u]));
        return paginate(
            items.map((o) => ({ ...o, ai_month_cost: round(byOrg.get(o.id)?._sum.cost ?? 0, 4), ai_month_calls: byOrg.get(o.id)?._count ?? 0 })),
            total,
            q.page,
            q.limit,
        );
    }

    async users(q: AdminListQueryType) {
        const where: Prisma.UserWhereInput = q.search ? { OR: [{ email: { contains: q.search, mode: 'insensitive' } }, { full_name: { contains: q.search, mode: 'insensitive' } }] } : {};
        const [items, total] = await Promise.all([
            this.prisma.user.findMany({ where, orderBy: { created_at: 'desc' }, ...skipTake(q.page, q.limit), select: { id: true, email: true, full_name: true, role: true, is_active: true, last_login_at: true, created_at: true, _count: { select: { memberships: true } } } }),
            this.prisma.user.count({ where }),
        ]);
        return paginate(items, total, q.page, q.limit);
    }

    async updateUser(actorId: string, actorRole: string, userId: string, dto: UpdateUserType) {
        if (actorId === userId && (dto.is_active === false || dto.role)) throw new BadRequestException('You cannot change your own role or deactivate yourself');
        if (dto.role === AuthRole.SUPER_ADMIN && actorRole !== AuthRole.SUPER_ADMIN) throw new BadRequestException('Only super admins can grant super admin');
        const user = await this.prisma.user.update({ where: { id: userId }, data: dto, select: { id: true, email: true, role: true, is_active: true } }).catch(() => {
            throw new NotFoundException('User not found');
        });
        await this.redis.del(userAuthCacheKey(userId));
        return user;
    }

    /** Permanently deletes a user (plus sole-member organizations, their files and tokens). Staff accounts need a super admin. */
    async deleteUser(actorId: string, actorRole: string, userId: string) {
        if (actorId === userId) throw new BadRequestException('You cannot delete your own account');
        const target = await this.prisma.user.findUnique({ where: { id: userId }, select: { email: true, role: true } });
        if (!target) throw new NotFoundException('User not found');
        if (target.role !== AuthRole.USER && actorRole !== AuthRole.SUPER_ADMIN) throw new BadRequestException('Only super admins can delete staff accounts');
        await this.accountDeletion.deleteUserAsAdmin(userId);
        await this.redis.del(userAuthCacheKey(userId));
        this.audit.log({ action: AuditActions.USER_DELETED, userId: actorId, entityType: 'user', entityId: userId, metadata: { email: target.email } });
        return { success: true };
    }

    /** Permanently deletes an organization with all its data and stored files. */
    async deleteOrganization(actorId: string, organizationId: string) {
        const org = await this.prisma.organization.findUnique({ where: { id: organizationId }, select: { id: true, name: true, memberships: { select: { user_id: true } } } });
        if (!org) throw new NotFoundException('Organization not found');
        const paths = (await this.prisma.document.findMany({ where: { organization_id: organizationId }, select: { path: true } })).map((d) => d.path);
        await this.prisma.organization.delete({ where: { id: organizationId } });
        await this.gcs.deleteByPrefix(`proposals/${organizationId}/`).catch(() => undefined);
        await this.gcs.deletePathsQuietly(paths);
        await Promise.all(org.memberships.map((m) => this.redis.del(membershipCacheKey(m.user_id, organizationId)).catch(() => undefined)));
        this.audit.log({ action: AuditActions.ORG_DELETED, userId: actorId, entityType: 'organization', entityId: organizationId, metadata: { name: org.name } });
        return { success: true };
    }

    async sources() {
        const sources = await this.prisma.procurementSource.findMany({ include: { system: { select: { name: true, country_code: true } }, checkpoints: true }, orderBy: { name: 'asc' } });
        return Promise.all(
            sources.map(async (s) => ({
                ...s,
                discovery: this.adapter(s.code)?.discover() ?? null,
                circuit: await this.http.getCircuitState(s.code),
                last_job: await this.prisma.syncJob.findFirst({ where: { source_id: s.id }, orderBy: { created_at: 'desc' } }),
            })),
        );
    }

    async updateSource(actorId: string, code: string, enabled: boolean) {
        const source = await this.prisma.procurementSource.update({ where: { code }, data: { enabled } }).catch(() => {
            throw new NotFoundException('Source not found');
        });
        this.audit.log({ action: AuditActions.SOURCE_UPDATED, userId: actorId, entityType: 'source', entityId: source.id, metadata: { code, enabled } });
        return source;
    }

    async triggerSync(actorId: string, code: string, jobType?: string) {
        this.registry.definition(code);
        const result = await this.sync.enqueue(code as SourceCode, actorId, jobType ?? 'INCREMENTAL');
        this.audit.log({ action: AuditActions.SOURCE_SYNC_TRIGGERED, userId: actorId, entityType: 'source', metadata: { code, ...result } });
        return result;
    }

    async checkHealth(code: string) {
        this.registry.definition(code);
        return this.health.check(code);
    }

    async resetCircuit(code: string) {
        await this.http.resetCircuit(code);
        return { success: true };
    }

    async syncJobs(q: SyncJobQueryType) {
        const where: Prisma.SyncJobWhereInput = { ...(q.source && { source: { code: q.source } }), ...(q.status && { status: q.status }) };
        const [items, total] = await Promise.all([
            this.prisma.syncJob.findMany({ where, orderBy: { created_at: 'desc' }, ...skipTake(q.page, q.limit), include: { source: { select: { code: true, name: true } } } }),
            this.prisma.syncJob.count({ where }),
        ]);
        return paginate(items, total, q.page, q.limit);
    }

    async integrationErrors(q: ErrorQueryType) {
        const where: Prisma.IntegrationErrorWhereInput = q.source ? { source: { code: q.source } } : {};
        const [items, total] = await Promise.all([
            this.prisma.integrationError.findMany({ where, orderBy: { created_at: 'desc' }, ...skipTake(q.page, q.limit), include: { source: { select: { code: true, name: true } } } }),
            this.prisma.integrationError.count({ where }),
        ]);
        return paginate(items, total, q.page, q.limit);
    }

    async notificationStats(days: number) {
        const since = new Date(Date.now() - days * DAY_MS);
        const [byType, emailed, unread] = await Promise.all([
            this.prisma.notification.groupBy({ by: ['type'], where: { created_at: { gte: since } }, _count: true, _sum: { group_count: true } }),
            this.prisma.notification.count({ where: { created_at: { gte: since }, emailed_at: { not: null } } }),
            this.prisma.notification.count({ where: { created_at: { gte: since }, read_at: null } }),
        ]);
        return { days, by_type: byType.map((t) => ({ type: t.type, notifications: t._count, items: t._sum.group_count })), emailed, unread };
    }

    async queues() {
        const queues = [this.syncQueue, this.matchingQueue, this.documentsQueue, this.notificationsQueue, this.aiQueue];
        return Promise.all(
            queues.map(async (q) => {
                const [counts, failed, schedulers] = await Promise.all([q.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed'), q.getFailed(0, 9), q.getJobSchedulers().catch(() => [])]);
                return {
                    name: q.name,
                    counts,
                    schedulers: schedulers.map((s: any) => ({ id: s.key ?? s.id, pattern: s.pattern, next: s.next ? new Date(s.next) : null })),
                    recent_failures: failed.map((j) => ({ id: j.id, name: j.name, failed_reason: j.failedReason, attempts: j.attemptsMade, finished_on: j.finishedOn ? new Date(j.finishedOn) : null })),
                };
            }),
        );
    }

    async retryFailed(queueName: string) {
        const queue = [this.syncQueue, this.matchingQueue, this.documentsQueue, this.notificationsQueue, this.aiQueue].find((q) => q.name === queueName);
        if (!queue) throw new NotFoundException('Queue not found');
        const failed = await queue.getFailed(0, 99);
        await Promise.all(failed.map((j) => j.retry().catch(() => undefined)));
        return { retried: failed.length };
    }

    async systemHealth() {
        const started = Date.now();
        let database = 'DOWN';
        try {
            await this.prisma.user.count({ take: 1 } as any);
            database = 'OK';
        } catch {
            database = 'DOWN';
        }
        const dbMs = Date.now() - started;
        const redis = (await this.redis.ping()) ? 'OK' : 'DOWN';
        return { database, database_ms: dbMs, redis, uptime_s: Math.round(process.uptime()), memory_mb: Math.round(process.memoryUsage().rss / 1024 / 1024), node: process.version };
    }

    private adapter(code: string) {
        const map: Record<string, { discover(): unknown }> = {
            KIMDIS: this.kimdis,
            CONSULTATIONS: this.consultations,
            ESIDIS_SERVICES: this.esidisServices,
            ESIDIS_WORKS: this.esidisWorks,
            CPV: this.cpv,
            TECH_SPECS: this.techSpecs,
        };
        return map[code];
    }
}
