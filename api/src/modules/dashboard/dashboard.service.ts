import { Injectable } from '@nestjs/common';
import { ConsultationStatus, MatchStatus, ProcurementStatus, ProjectStatus, SavedItemType, WorkflowStatus } from 'generated/prisma';
import { savedByOrganization } from '@/modules/saved-items/utils/saved-items.utils';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { RedisService } from '@/core/databases/redis/redis.service';
import { round } from '@/shared/utils/text/stats.utils';
import { opportunityListSelect, toOpportunityListItem } from '@/modules/opportunities/utils/opportunity.selects';
import { openCompetitionWhere } from '@/modules/opportunities/utils/opportunity-access.utils';
import { AnalyticsService } from '@/modules/market/services/analytics.service';
import { AnalyticsQuerySchema } from '@/modules/market/dto/market-query.schema';

const DAY_MS = 86_400_000;

/**
 * Main dashboard (spec §19, §50): what appeared, what matters, what's due, what to
 * investigate and what's happening in the market — scoped to the organization's projects.
 */
@Injectable()
export class DashboardService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly redis: RedisService,
        private readonly analytics: AnalyticsService,
    ) {}

    async get(orgId: string, userId: string, projectId?: string) {
        const now = new Date();
        const matchScope = { organization_id: orgId, status: { not: MatchStatus.DISMISSED }, ...(projectId && { project_id: projectId }) };
        const relevant = { matches: { some: matchScope } };
        const tracked = { OR: [savedByOrganization(orgId), { trackings: { some: { organization_id: orgId, assignee_id: { not: null } } } }] };
        const select = opportunityListSelect(orgId);

        const [newOpps, topMatches, deadlines, recentAwards, kpiNew, kpiHigh, kpiDeadlines, kpiActiveBids, kpiSaved, activeValue, consultations, projects, myTasks] = await Promise.all([
            this.prisma.opportunity.findMany({ where: { ...relevant, published_at: { gte: new Date(now.getTime() - 7 * DAY_MS) } }, orderBy: { published_at: 'desc' }, take: 8, select }),
            this.prisma.opportunity.findMany({
                where: { status: { in: [ProcurementStatus.ACTIVE, ProcurementStatus.UPCOMING] }, matches: { some: { ...matchScope, score: { gte: 60 } } } },
                orderBy: { submission_deadline: { sort: 'asc', nulls: 'last' } },
                take: 40,
                select,
            }),
            this.prisma.opportunity.findMany({
                where: { status: ProcurementStatus.ACTIVE, submission_deadline: { gte: now, lte: new Date(now.getTime() + 14 * DAY_MS) }, OR: [relevant, tracked] },
                orderBy: { submission_deadline: 'asc' },
                take: 8,
                select,
            }),
            this.prisma.opportunity.findMany({
                where: { status: { in: [ProcurementStatus.AWARDED, ProcurementStatus.CONTRACTED] }, OR: [relevant, tracked] },
                orderBy: { updated_at: 'desc' },
                take: 6,
                select,
            }),
            this.prisma.opportunity.count({ where: { ...relevant, published_at: { gte: new Date(now.getTime() - 7 * DAY_MS) } } }),
            this.prisma.opportunity.count({ where: { status: ProcurementStatus.ACTIVE, submission_deadline: { gt: now }, matches: { some: { ...matchScope, score: { gte: 80 } } }, ...openCompetitionWhere } }),
            this.prisma.opportunity.count({ where: { status: ProcurementStatus.ACTIVE, submission_deadline: { gte: now, lte: new Date(now.getTime() + 14 * DAY_MS) }, OR: [relevant, tracked] } }),
            this.prisma.opportunityTracking.count({ where: { organization_id: orgId, workflow_status: { in: [WorkflowStatus.BID, WorkflowStatus.PROPOSAL, WorkflowStatus.SUBMITTED] } } }),
            this.prisma.savedItem.count({ where: { organization_id: orgId, item_type: SavedItemType.OPPORTUNITY } }),
            this.prisma.opportunity.aggregate({ where: { status: ProcurementStatus.ACTIVE, submission_deadline: { gt: now }, ...relevant, ...openCompetitionWhere }, _sum: { estimated_value: true }, _count: true }),
            this.relevantConsultations(orgId),
            this.prisma.project.findMany({ where: { organization_id: orgId, status: ProjectStatus.ACTIVE }, select: { id: true, name: true, color: true }, orderBy: { created_at: 'asc' } }),
            this.prisma.task.findMany({ where: { organization_id: orgId, owner_id: userId, status: { in: ['TODO', 'IN_PROGRESS'] } }, orderBy: { due_date: { sort: 'asc', nulls: 'last' } }, take: 5, include: { opportunity: { select: { id: true, title: true } } } }),
        ]);

        const projectCounts = await Promise.all(
            projects.map(async (p) => ({
                ...p,
                active: await this.prisma.opportunityMatch.count({ where: { project_id: p.id, status: { not: MatchStatus.DISMISSED }, opportunity: { status: ProcurementStatus.ACTIVE, ...openCompetitionWhere } } }),
                new: await this.prisma.opportunityMatch.count({ where: { project_id: p.id, status: MatchStatus.NEW } }),
            })),
        );

        const ranked = topMatches.map(toOpportunityListItem).sort((a, b) => (b.match?.score ?? 0) - (a.match?.score ?? 0)).slice(0, 8);
        const trends = await this.redis.remember(`dashboard-trend:${orgId}:${projectId ?? 'all'}`, 3600, () =>
            this.analytics.trends(orgId, AnalyticsQuerySchema.parse({ months: '12', ...(projectId && { project_id: projectId }) })).catch(() => []),
        );

        return {
            kpis: {
                new_opportunities_7d: kpiNew,
                high_relevance_active: kpiHigh,
                deadlines_14d: kpiDeadlines,
                open_consultations: consultations.total,
                active_bids: kpiActiveBids,
                saved: kpiSaved,
                active_matched: activeValue._count,
                active_matched_value: round(activeValue._sum.estimated_value ?? 0),
            },
            new_opportunities: newOpps.map(toOpportunityListItem),
            top_matches: ranked,
            upcoming_deadlines: deadlines.map(toOpportunityListItem),
            recent_awards: recentAwards.map(toOpportunityListItem),
            consultations: consultations.items,
            projects: projectCounts,
            my_tasks: myTasks,
            market_trend: trends,
            has_projects: projects.length > 0,
            generated_at: now,
        };
    }

    /** Open consultations relevant to the org's CPVs of interest (or all open when none set). */
    private async relevantConsultations(orgId: string) {
        const org = await this.prisma.organization.findUnique({ where: { id: orgId }, select: { cpv_codes: true } });
        const where = { status: ConsultationStatus.OPEN, ...(org?.cpv_codes.length && { cpv_codes: { hasSome: org.cpv_codes } }) };
        const [items, total] = await Promise.all([
            this.prisma.consultation.findMany({ where, orderBy: { published_at: 'desc' }, take: 5, select: { id: true, title: true, authority_name: true, comment_deadline: true, status: true, cpv_codes: true } }),
            this.prisma.consultation.count({ where }),
        ]);
        return { items, total };
    }
}
