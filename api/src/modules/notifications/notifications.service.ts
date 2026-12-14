import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { NotificationChannel, NotificationType, Prisma, ProcurementStage, ProcurementStatus, ProjectStatus } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { savedByOrganization } from '@/modules/saved-items/utils/saved-items.utils';
import { RedisService } from '@/core/databases/redis/redis.service';
import { NotificationJobNames, Queues } from '@/core/queues/queues.constants';
import { PlatformMailerService } from '@/modules/internal/mailer/platform-mailer.service';
import { paginate, skipTake } from '@/shared/utils/pagination/pagination.utils';
import { normalizeText } from '@/shared/utils/text/text.utils';
import type { NotificationQueryType } from './dto/notification-query.schema';

interface NotificationItem {
    id: string;
    label: string;
    meta?: string;
    kind?: 'opportunity' | 'consultation';
}

interface GroupedInput {
    organizationId: string;
    userId: string;
    type: NotificationType;
    projectId?: string | null;
    projectName?: string | null;
    items: NotificationItem[];
    channels: NotificationChannel[];
}

const EMAIL_DELAY_MS = 10 * 60_000;
const MAX_GROUP_ITEMS = 20;
const DAY_MS = 86_400_000;

const money = (v: number | null | undefined) => (v ? `€${Math.round(v).toLocaleString('el-GR')}` : 'Value unavailable');
const day = (d: Date | null | undefined) => (d ? new Date(d).toISOString().slice(0, 10).split('-').reverse().join('/') : 'n/a');

/**
 * In-app + email notifications (spec §28, §53). Similar notifications are grouped per
 * user/type/project/day so users are not spammed; emails are delayed and sent once per
 * group with the accumulated items.
 */
@Injectable()
export class NotificationsService {
    private readonly logger = new Logger(NotificationsService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly redis: RedisService,
        private readonly mailer: PlatformMailerService,
        @InjectQueue(Queues.NOTIFICATIONS) private readonly queue: Queue,
    ) {}

    // ── User-facing ─────────────────────────────────────────────────────────

    async list(orgId: string, userId: string, query: NotificationQueryType) {
        const where: Prisma.NotificationWhereInput = {
            organization_id: orgId,
            user_id: userId,
            ...(query.unread && { read_at: null }),
            ...(query.type && { type: query.type }),
            ...(query.project_id && { project_id: query.project_id }),
        };
        const [items, total] = await Promise.all([
            this.prisma.notification.findMany({ where, orderBy: { updated_at: 'desc' }, ...skipTake(query.page, query.limit), include: { project: { select: { id: true, name: true, color: true } } } }),
            this.prisma.notification.count({ where }),
        ]);
        return paginate(items, total, query.page, query.limit);
    }

    async unreadCount(orgId: string, userId: string) {
        const count = await this.prisma.notification.count({ where: { organization_id: orgId, user_id: userId, read_at: null } });
        return { count };
    }

    async markRead(orgId: string, userId: string, id: string) {
        const result = await this.prisma.notification.updateMany({ where: { id, organization_id: orgId, user_id: userId }, data: { read_at: new Date() } });
        if (!result.count) throw new NotFoundException('Notification not found');
        return { success: true };
    }

    async markAllRead(orgId: string, userId: string) {
        const result = await this.prisma.notification.updateMany({ where: { organization_id: orgId, user_id: userId, read_at: null }, data: { read_at: new Date() } });
        return { updated: result.count };
    }

    // ── Event dispatchers ───────────────────────────────────────────────────

    async dispatchMatchEvents(organizationId: string, projectId: string, projectName: string, matches: { opportunityId: string; score: number; estimatedValue: number | null }[]) {
        const rules = await this.prisma.notificationRule.findMany({ where: { organization_id: organizationId, enabled: true, OR: [{ project_id: projectId }, { project_id: null }] } });
        if (!rules.length) return;
        const opps = await this.prisma.opportunity.findMany({
            where: { id: { in: matches.map((m) => m.opportunityId) } },
            select: { id: true, title: true, estimated_value: true, submission_deadline: true, status: true, authority: { select: { name: true } } },
        });
        const oppById = new Map(opps.map((o) => [o.id, o]));
        const item = (m: { opportunityId: string; score: number }): NotificationItem => {
            const o = oppById.get(m.opportunityId);
            return { id: m.opportunityId, label: o?.title ?? 'Opportunity', meta: `Match ${m.score}/100 · ${money(o?.estimated_value)} · Deadline ${day(o?.submission_deadline)}${o?.authority ? ` · ${o.authority.name}` : ''}` };
        };

        for (const rule of rules) {
            const minScore = rule.min_score ?? 0;
            const eligible = matches.filter((m) => m.score >= minScore && oppById.get(m.opportunityId)?.status !== ProcurementStatus.CLOSED);
            const send = async (type: NotificationType, list: typeof matches) =>
                list.length && this.createGrouped({ organizationId, userId: rule.user_id, type, projectId, projectName, items: list.map(item), channels: rule.channels });

            if (rule.events.includes(NotificationType.HIGH_SCORE_MATCH)) await send(NotificationType.HIGH_SCORE_MATCH, eligible.filter((m) => m.score >= Math.max(80, minScore)));
            if (rule.events.includes(NotificationType.BUDGET_MATCH) && rule.min_budget) await send(NotificationType.BUDGET_MATCH, eligible.filter((m) => (m.estimatedValue ?? 0) >= rule.min_budget!));
            if (rule.events.includes(NotificationType.NEW_MATCH)) {
                const highAlreadySent = rule.events.includes(NotificationType.HIGH_SCORE_MATCH) ? new Set(eligible.filter((m) => m.score >= Math.max(80, minScore)).map((m) => m.opportunityId)) : new Set<string>();
                await send(NotificationType.NEW_MATCH, eligible.filter((m) => !highAlreadySent.has(m.opportunityId)));
            }
        }
    }

    async dispatchStatusChanges(changes: { id: string; from: string; to: string }[]) {
        if (!changes.length) return;
        const ids = changes.map((c) => c.id);
        const [assigned, saved, matches] = await Promise.all([
            this.prisma.opportunityTracking.findMany({ where: { opportunity_id: { in: ids }, assignee_id: { not: null } }, select: { organization_id: true, opportunity_id: true, assignee_id: true } }),
            this.prisma.savedItem.findMany({ where: { opportunity_id: { in: ids } }, select: { organization_id: true, opportunity_id: true } }),
            this.prisma.opportunityMatch.findMany({ where: { opportunity_id: { in: ids }, score: { gte: 50 } }, select: { organization_id: true, project_id: true, opportunity_id: true } }),
        ]);
        // Organizations following an opportunity: it is saved, or assigned to someone.
        const trackings: { organization_id: string; opportunity_id: string; assignee_id: string | null }[] = [...assigned, ...saved.map((s) => ({ organization_id: s.organization_id, opportunity_id: s.opportunity_id!, assignee_id: null }))];
        if (!trackings.length && !matches.length) return;

        const opps = await this.prisma.opportunity.findMany({ where: { id: { in: ids } }, select: { id: true, title: true } });
        const titles = new Map(opps.map((o) => [o.id, o.title]));
        const changeById = new Map(changes.map((c) => [c.id, c]));
        const label = (id: string) => ({ id, label: titles.get(id) ?? 'Opportunity', meta: `${changeById.get(id)?.from} → ${changeById.get(id)?.to}` });

        const projectIds = Array.from(new Set(matches.map((m) => m.project_id)));
        const rules = await this.prisma.notificationRule.findMany({
            where: { enabled: true, OR: [{ project_id: { in: projectIds } }, { organization_id: { in: trackings.map((t) => t.organization_id) }, project_id: null }] },
        });

        for (const rule of rules) {
            const wantsStatus = rule.events.includes(NotificationType.STATUS_CHANGED);
            const wantsHistorical = rule.events.includes(NotificationType.SIMILAR_HISTORICAL);
            if (!wantsStatus && !wantsHistorical) continue;
            const relevant = new Set([
                ...matches.filter((m) => m.organization_id === rule.organization_id && (!rule.project_id || m.project_id === rule.project_id)).map((m) => m.opportunity_id),
                ...trackings.filter((t) => t.organization_id === rule.organization_id && !rule.project_id).map((t) => t.opportunity_id),
            ]);
            const statusItems = [...relevant].filter((id) => wantsStatus).map(label);
            const historicalItems = [...relevant].filter((id) => wantsHistorical && ['AWARDED', 'CONTRACTED'].includes(changeById.get(id)?.to ?? '')).map(label);
            if (statusItems.length) await this.createGrouped({ organizationId: rule.organization_id, userId: rule.user_id, type: NotificationType.STATUS_CHANGED, projectId: rule.project_id, items: statusItems, channels: rule.channels });
            if (historicalItems.length) await this.createGrouped({ organizationId: rule.organization_id, userId: rule.user_id, type: NotificationType.SIMILAR_HISTORICAL, projectId: rule.project_id, items: historicalItems, channels: rule.channels });
        }

        // Assignees always hear about status changes of their opportunities.
        for (const t of trackings.filter((x) => x.assignee_id)) {
            const covered = rules.some((r) => r.user_id === t.assignee_id && r.organization_id === t.organization_id && r.events.includes(NotificationType.STATUS_CHANGED));
            if (!covered) await this.createGrouped({ organizationId: t.organization_id, userId: t.assignee_id!, type: NotificationType.STATUS_CHANGED, items: [label(t.opportunity_id)], channels: [NotificationChannel.IN_APP] });
        }
    }

    async dispatchNewConsultations(consultationIds: string[]) {
        if (!consultationIds.length) return;
        const consultations = await this.prisma.consultation.findMany({ where: { id: { in: consultationIds } }, select: { id: true, title: true, normalized_title: true, cpv_codes: true, authority_name: true, comment_deadline: true } });
        const projects = await this.prisma.project.findMany({
            where: { status: ProjectStatus.ACTIVE, stages: { has: ProcurementStage.CONSULTATION } },
            include: { filters: { where: { is_active: true } }, notification_rules: { where: { enabled: true, events: { has: NotificationType.NEW_CONSULTATION } } }, organization: { select: { cpv_codes: true } } },
        });

        for (const project of projects) {
            if (!project.notification_rules.length) continue;
            const defs = project.filters.map((f) => f.definition as any);
            const terms = defs.flatMap((d) => this.collectValues(d, ['keyword', 'phrase'])).map(normalizeText);
            const cpvs = [...defs.flatMap((d) => this.collectValues(d, ['cpv', 'cpv_tree'])), ...project.organization.cpv_codes];
            const relevant = consultations.filter(
                (c) =>
                    terms.some((t) => t && c.normalized_title.includes(t)) ||
                    c.cpv_codes.some((code) => cpvs.some((p) => code.slice(0, 4) === p.slice(0, 4))),
            );
            if (!relevant.length) continue;
            for (const rule of project.notification_rules) {
                await this.createGrouped({
                    organizationId: project.organization_id,
                    userId: rule.user_id,
                    type: NotificationType.NEW_CONSULTATION,
                    projectId: project.id,
                    projectName: project.name,
                    items: relevant.map((c) => ({ id: c.id, kind: 'consultation', label: c.title, meta: `${c.authority_name ?? 'Authority unavailable'} · Comments until ${day(c.comment_deadline)}` })),
                    channels: rule.channels,
                });
            }
        }
    }

    /** Daily scan: active opportunities (matched or tracked) with deadlines inside each rule's window. */
    async deadlineScan() {
        const rules = await this.prisma.notificationRule.findMany({ where: { enabled: true, events: { has: NotificationType.DEADLINE_APPROACHING } } });
        for (const rule of rules) {
            const windowDays = rule.deadline_within_days ?? 7;
            const until = new Date(Date.now() + windowDays * DAY_MS);
            const opps = await this.prisma.opportunity.findMany({
                where: {
                    status: ProcurementStatus.ACTIVE,
                    submission_deadline: { gte: new Date(), lte: until },
                    OR: [
                        { matches: { some: { organization_id: rule.organization_id, ...(rule.project_id && { project_id: rule.project_id }), score: { gte: rule.min_score ?? 50 } } } },
                        savedByOrganization(rule.organization_id),
                        { trackings: { some: { organization_id: rule.organization_id, assignee_id: rule.user_id } } },
                    ],
                },
                select: { id: true, title: true, submission_deadline: true, estimated_value: true },
                take: 50,
            });
            const fresh: typeof opps = [];
            for (const o of opps) {
                const key = `deadline-notified:${rule.user_id}:${o.id}`;
                if (await this.redis.get(key)) continue;
                await this.redis.set(key, 1, windowDays * DAY_MS / 1000 + DAY_MS / 1000);
                fresh.push(o);
            }
            if (fresh.length) {
                await this.createGrouped({
                    organizationId: rule.organization_id,
                    userId: rule.user_id,
                    type: NotificationType.DEADLINE_APPROACHING,
                    projectId: rule.project_id,
                    items: fresh.map((o) => ({ id: o.id, label: o.title, meta: `Deadline ${day(o.submission_deadline)} · ${money(o.estimated_value)}` })),
                    channels: rule.channels,
                });
            }
        }
    }

    /** One-off notification (assignment, mention, task). */
    async notifyUser(input: { organizationId: string; userId: string; type: NotificationType; title: string; body?: string; opportunityId?: string; data?: Record<string, unknown>; email?: boolean }) {
        const notification = await this.prisma.notification.create({
            data: {
                organization_id: input.organizationId,
                user_id: input.userId,
                type: input.type,
                title: input.title,
                body: input.body,
                opportunity_id: input.opportunityId,
                data: (input.data ?? {}) as Prisma.InputJsonValue,
            },
        });
        if (input.email) await this.queueEmail(notification.id);
        return notification;
    }

    // ── Delivery ────────────────────────────────────────────────────────────

    async deliverEmail(notificationId: string) {
        const n = await this.prisma.notification.findUnique({ where: { id: notificationId }, include: { user: { select: { email: true, is_active: true } }, organization: { select: { name: true } } } });
        if (!n || n.emailed_at || !n.user.is_active) return;
        const data = (n.data as { items?: NotificationItem[] }) ?? {};
        await this.mailer.send({
            to: n.user.email,
            subject: n.title,
            title: n.title,
            intro: n.body ?? `Update from ${n.organization.name}.`,
            items: (data.items ?? []).slice(0, 10).map((i) => ({
                label: i.label,
                meta: i.meta,
                url: this.mailer.url(i.kind === 'consultation' ? `/consultations/${i.id}` : `/opportunities/${i.id}`),
            })),
            ctaUrl: this.mailer.url('/notifications'),
            ctaLabel: 'Open notifications',
        });
        await this.prisma.notification.update({ where: { id: n.id }, data: { emailed_at: new Date() } });
    }

    private async createGrouped(input: GroupedInput) {
        if (!input.items.length) return;
        const groupKey = `${input.type}:${input.projectId ?? 'org'}:${new Date().toISOString().slice(0, 10)}`;
        const existing = await this.prisma.notification.findFirst({
            where: { user_id: input.userId, organization_id: input.organizationId, group_key: groupKey, read_at: null },
            orderBy: { created_at: 'desc' },
        });

        let notification;
        if (existing) {
            const prior = ((existing.data as any)?.items ?? []) as NotificationItem[];
            const merged = [...input.items.filter((i) => !prior.some((p) => p.id === i.id)), ...prior].slice(0, MAX_GROUP_ITEMS);
            const count = existing.group_count + input.items.filter((i) => !prior.some((p) => p.id === i.id)).length;
            notification = await this.prisma.notification.update({
                where: { id: existing.id },
                data: { group_count: count, title: this.title(input.type, count, input.projectName), data: { ...(existing.data as object), items: merged } as unknown as Prisma.InputJsonValue },
            });
        } else {
            notification = await this.prisma.notification.create({
                data: {
                    organization_id: input.organizationId,
                    user_id: input.userId,
                    type: input.type,
                    project_id: input.projectId ?? null,
                    opportunity_id: input.items.length === 1 && input.items[0].kind !== 'consultation' ? input.items[0].id : null,
                    group_key: groupKey,
                    group_count: input.items.length,
                    title: this.title(input.type, input.items.length, input.projectName),
                    body: input.items.length === 1 ? input.items[0].label : null,
                    data: { items: input.items.slice(0, MAX_GROUP_ITEMS) } as unknown as Prisma.InputJsonValue,
                },
            });
        }

        if (input.channels.includes(NotificationChannel.EMAIL)) await this.queueEmail(notification.id);
    }

    private async queueEmail(notificationId: string) {
        // Same jobId while pending → one email per group even if more items arrive.
        await this.queue.add(NotificationJobNames.DELIVER_EMAIL, { notificationId }, { jobId: `email-${notificationId}`, delay: EMAIL_DELAY_MS }).catch((e) => this.logger.warn(`Email queue failed: ${e.message}`));
    }

    private title(type: NotificationType, count: number, projectName?: string | null): string {
        const inProject = projectName ? ` in ${projectName}` : '';
        const plural = (s: string) => (count === 1 ? s : `${s}s`);
        switch (type) {
            case NotificationType.NEW_MATCH:
                return `${count} new ${plural('match')}${inProject}`;
            case NotificationType.HIGH_SCORE_MATCH:
                return `${count} high-scoring ${plural('opportunity')}${inProject}`;
            case NotificationType.BUDGET_MATCH:
                return `${count} ${plural('opportunity')} above your budget threshold${inProject}`;
            case NotificationType.DEADLINE_APPROACHING:
                return `${count} ${plural('deadline')} approaching${inProject}`;
            case NotificationType.NEW_CONSULTATION:
                return `${count} new ${plural('consultation')}${inProject}`;
            case NotificationType.STATUS_CHANGED:
                return `${count} ${plural('opportunity')} changed status`;
            case NotificationType.SIMILAR_HISTORICAL:
                return `${count} similar ${plural('competition')} awarded`;
            default:
                return `${count} ${plural('update')}`;
        }
    }

    private collectValues(def: any, fields: string[]): string[] {
        if (!def || !Array.isArray(def.conditions)) return [];
        return def.conditions.flatMap((c: any) => (c?.conditions ? this.collectValues(c, fields) : fields.includes(c?.field) ? (Array.isArray(c.value) ? c.value : [c.value]).map(String) : []));
    }
}
