import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { BidDecision, Language, NotificationType, OrgRole, Prisma, ProcurementStatus, WorkflowStatus } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { OrgContext, hasOrgRole } from '@/shared/interfaces/org-context.interface';
import { normalizeText } from '@/shared/utils/text/text.utils';
import { paginate, skipTake } from '@/shared/utils/pagination/pagination.utils';
import { FilterBuilderService } from '@/modules/filters/filter-builder.service';
import { AuditActions, AuditService } from '@/modules/audit/audit.service';
import { NotificationsService } from '@/modules/notifications/notifications.service';
import { OrganizationsService } from '@/modules/organizations/services/organizations.service';
import { ComparablesService } from '@/modules/intelligence/comparables.service';
import { savedByOrganization, savedSelect, withIsSaved } from '@/modules/saved-items/utils/saved-items.utils';
import { opportunityListSelect, toOpportunityListItem } from './utils/opportunity.selects';
import { accessFlags, esidisSubmission, openCompetitionWhere } from './utils/opportunity-access.utils';
import type { OpportunityQueryType } from './dto/opportunity-query.schema';
import { BidDecisionDto, UpdateTrackingDto } from './dto/update-tracking.dto';

@Injectable()
export class OpportunitiesService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly filters: FilterBuilderService,
        private readonly audit: AuditService,
        private readonly notifications: NotificationsService,
        private readonly organizations: OrganizationsService,
        private readonly comparables: ComparablesService,
    ) {}

    buildWhere(orgId: string, userId: string, query: Partial<OpportunityQueryType>): Prisma.OpportunityWhereInput {
        const and: Prisma.OpportunityWhereInput[] = [];
        if (query.q) {
            const q = query.q.trim();
            and.push({
                OR: [
                    { normalized_title: { contains: normalizeText(q) } },
                    { description: { contains: q, mode: 'insensitive' } },
                    { reference_number: q },
                    { procedure_number: q },
                    { authority: { normalized_name: { contains: normalizeText(q) } } },
                ],
            });
        }
        if (query.status?.length) and.push({ status: { in: query.status } });
        if (query.stage?.length) and.push({ stage: { in: query.stage } });
        if (query.procedure_type?.length) and.push({ procedure_type: { in: query.procedure_type } });
        if (query.contract_type?.length) and.push({ contract_type: { in: query.contract_type } });
        if (query.cpv?.length) and.push({ OR: query.cpv.map((c) => (c.includes('-') ? { cpv_codes: { has: c } } : { main_cpv: { startsWith: c } })) });
        if (query.region?.length) and.push({ region_code: { in: query.region } });
        if (query.authority_id?.length) and.push({ authority_id: { in: query.authority_id } });
        if (query.min_budget !== undefined || query.max_budget !== undefined) {
            and.push({ estimated_value: { ...(query.min_budget !== undefined && { gte: query.min_budget }), ...(query.max_budget !== undefined && { lte: query.max_budget }) } });
        }
        if (query.deadline_from || query.deadline_to) and.push({ submission_deadline: { ...(query.deadline_from && { gte: query.deadline_from }), ...(query.deadline_to && { lte: query.deadline_to }) } });
        if (query.published_from || query.published_to) and.push({ published_at: { ...(query.published_from && { gte: query.published_from }), ...(query.published_to && { lte: query.published_to }) } });
        if (query.biddable) and.push({ status: ProcurementStatus.ACTIVE, submission_deadline: { gt: new Date() } }, openCompetitionWhere);
        if (query.project_id || query.min_score !== undefined) {
            and.push({ matches: { some: { organization_id: orgId, ...(query.project_id && { project_id: query.project_id }), ...(query.min_score !== undefined && { score: { gte: query.min_score } }), status: { not: 'DISMISSED' } } } });
        }
        if (query.saved) and.push(savedByOrganization(orgId));
        if (query.assigned_to_me || query.workflow_status?.length) {
            and.push({
                trackings: {
                    some: {
                        organization_id: orgId,
                        ...(query.assigned_to_me && { assignee_id: userId }),
                        ...(query.workflow_status?.length && { workflow_status: { in: query.workflow_status } }),
                    },
                },
            });
        }
        if (query.filter) {
            const tree = this.filters.toOpportunityWhere(this.filters.parse(query.filter));
            if (Object.keys(tree).length) and.push(tree);
        }
        return and.length ? { AND: and } : {};
    }

    async findAll(orgId: string, userId: string, query: OpportunityQueryType) {
        const where = this.buildWhere(orgId, userId, query);
        const dir = query.order_direction;
        const orderBy: Prisma.OpportunityOrderByWithRelationInput[] =
            query.order_by === 'deadline'
                ? [{ submission_deadline: { sort: dir ?? 'asc', nulls: 'last' } }]
                : query.order_by === 'value'
                  ? [{ estimated_value: { sort: dir ?? 'desc', nulls: 'last' } }]
                  : [{ published_at: { sort: dir ?? 'desc', nulls: 'last' } }];

        if (query.order_by === 'score') {
            return this.findAllByScore(orgId, where, query);
        }

        const [rows, total] = await Promise.all([
            this.prisma.opportunity.findMany({ where, orderBy: [...orderBy, { id: 'asc' }], ...skipTake(query.page, query.limit), select: opportunityListSelect(orgId) }),
            this.prisma.opportunity.count({ where }),
        ]);
        return paginate(rows.map(toOpportunityListItem), total, query.page, query.limit);
    }

    /** Ranked by the organization's best match score. */
    private async findAllByScore(orgId: string, where: Prisma.OpportunityWhereInput, query: OpportunityQueryType) {
        const matchWhere: Prisma.OpportunityMatchWhereInput = { organization_id: orgId, status: { not: 'DISMISSED' }, opportunity: where, ...(query.project_id && { project_id: query.project_id }) };
        const grouped = await this.prisma.opportunityMatch.groupBy({ by: ['opportunity_id'], where: matchWhere, _max: { score: true }, orderBy: { _max: { score: 'desc' } }, ...skipTake(query.page, query.limit) });
        const totalGroups = await this.prisma.opportunityMatch.groupBy({ by: ['opportunity_id'], where: matchWhere });
        const ids = grouped.map((g) => g.opportunity_id);
        const rows = await this.prisma.opportunity.findMany({ where: { id: { in: ids } }, select: opportunityListSelect(orgId) });
        const byId = new Map(rows.map((r) => [r.id, r]));
        return paginate(ids.map((id) => byId.get(id)).filter(Boolean).map((r) => toOpportunityListItem(r!)), totalGroups.length, query.page, query.limit);
    }

    async findOne(orgId: string, id: string) {
        const opportunity = await this.prisma.opportunity.findUnique({
            where: { id },
            include: {
                authority: true,
                source_records: { select: { id: true, dataset: true, source_record_id: true, source_url: true, retrieved_at: true, published_at: true, source: { select: { code: true, name: true } } }, orderBy: { retrieved_at: 'desc' } },
                documents: { select: { id: true, name: true, document_type: true, source_url: true, published_at: true, retrieved_at: true, source_code: true, text_status: true, page_count: true }, orderBy: { published_at: 'desc' } },
                consultations: { select: { id: true, title: true, status: true, published_at: true, comment_deadline: true, official_url: true } },
                awards: { select: { id: true, reference_number: true, award_value: true, award_date: true, official_url: true, suppliers: { select: { supplier: { select: { id: true, name: true } } } } } },
                contracts: { select: { id: true, reference_number: true, contract_value: true, signed_date: true, end_date: true, bids_submitted: true, official_url: true, suppliers: { select: { supplier: { select: { id: true, name: true } } } } } },
                trackings: { where: { organization_id: orgId }, include: { assignee: { select: { id: true, full_name: true, email: true } } } },
                ...savedSelect(orgId),
                matches: { where: { organization_id: orgId }, orderBy: { score: 'desc' }, include: { project: { select: { id: true, name: true, color: true } } } },
                analyses: { orderBy: { generated_at: 'desc' } },
                bid_analyses: { where: { organization_id: orgId }, orderBy: { generated_at: 'desc' }, take: 1, include: { created_by: { select: { id: true, full_name: true, email: true } } } },
                price_analyses: { where: { organization_id: orgId }, orderBy: { generated_at: 'desc' }, take: 1 },
                proposals: { where: { organization_id: orgId }, select: { id: true, title: true, status: true, current_version: true, updated_at: true } },
                _count: { select: { comments: { where: { organization_id: orgId } }, tasks: { where: { organization_id: orgId } } } },
            },
        });
        if (!opportunity) throw new NotFoundException('Opportunity not found');

        const cpvs = opportunity.cpv_codes.length
            ? await this.prisma.cpv.findMany({ where: { code: { in: opportunity.cpv_codes } }, select: { code: true, description_el: true, description_en: true, parent_code: true } })
            : [];
        // Per language: the analysis of the current source data, else the most recent one (shown as stale).
        const latest = (kind: string, language: Language) => {
            const ofKind = opportunity.analyses.filter((a) => a.kind === kind && a.language === language);
            return ofKind.find((a) => a.source_data_version === opportunity.content_hash) ?? ofKind[0] ?? null;
        };
        const byLanguage = (kind: string) => ({ el: this.withStaleness(latest(kind, Language.el), opportunity.content_hash), en: this.withStaleness(latest(kind, Language.en), opportunity.content_hash) });
        const { trackings, analyses, bid_analyses, price_analyses, embedding, ...rest } = withIsSaved(opportunity);

        return {
            ...rest,
            cpvs,
            tracking: trackings[0] ?? null,
            analysis: {
                summary: byLanguage('SUMMARY'),
                requirements: byLanguage('REQUIREMENTS'),
            },
            bid_analysis: bid_analyses[0] ?? null,
            price_analysis: price_analyses[0] ?? null,
            is_biddable: opportunity.status === ProcurementStatus.ACTIVE && !!opportunity.submission_deadline && opportunity.submission_deadline > new Date(),
            ...accessFlags(opportunity),
            esidis: esidisSubmission(opportunity),
        };
    }

    async history(id: string, months = 36) {
        const opp = await this.prisma.opportunity.findUnique({ where: { id }, select: { id: true, title: true, cpv_codes: true, authority_id: true, estimated_value: true, procedure_type: true, authority: { select: { authority_type: true } } } });
        if (!opp) throw new NotFoundException('Opportunity not found');
        const result = await this.comparables.find({ ...opp, authority_type: opp.authority?.authority_type }, { months, limit: 30 });
        const supplierWins = new Map<string, { id: string; name: string; wins: number; total: number }>();
        result.records.forEach((r) =>
            r.suppliers.forEach((s) => {
                const entry = supplierWins.get(s.id) ?? { id: s.id, name: s.name, wins: 0, total: 0 };
                entry.wins++;
                entry.total += r.value;
                supplierWins.set(s.id, entry);
            }),
        );
        return {
            ...result,
            top_suppliers: [...supplierWins.values()].sort((a, b) => b.wins - a.wins || b.total - a.total).slice(0, 10),
        };
    }

    async updateTracking(org: OrgContext, userId: string, opportunityId: string, dto: UpdateTrackingDto) {
        this.assertCanEdit(org);
        await this.assertExists(opportunityId);
        if (dto.assignee_id) await this.organizations.assertMember(org.id, dto.assignee_id);

        const before = await this.prisma.opportunityTracking.findUnique({ where: { organization_id_opportunity_id: { organization_id: org.id, opportunity_id: opportunityId } } });
        const data = {
            ...(dto.workflow_status && { workflow_status: dto.workflow_status }),
            ...(dto.assignee_id !== undefined && { assignee_id: dto.assignee_id }),
        };
        const tracking = await this.prisma.opportunityTracking.upsert({
            where: { organization_id_opportunity_id: { organization_id: org.id, opportunity_id: opportunityId } },
            create: { organization_id: org.id, opportunity_id: opportunityId, ...data },
            update: data,
            include: { assignee: { select: { id: true, full_name: true, email: true } }, opportunity: { select: { title: true } } },
        });

        if (dto.workflow_status && dto.workflow_status !== before?.workflow_status) {
            this.audit.log({ action: AuditActions.OPPORTUNITY_STATUS_CHANGED, organizationId: org.id, userId, entityType: 'opportunity', entityId: opportunityId, metadata: { from: before?.workflow_status ?? WorkflowStatus.NEW, to: dto.workflow_status } });
        }
        if (dto.assignee_id !== undefined && dto.assignee_id !== before?.assignee_id) {
            this.audit.log({ action: AuditActions.OPPORTUNITY_ASSIGNED, organizationId: org.id, userId, entityType: 'opportunity', entityId: opportunityId, metadata: { from: before?.assignee_id ?? null, to: dto.assignee_id } });
            if (dto.assignee_id && dto.assignee_id !== userId) {
                await this.notifications.notifyUser({ organizationId: org.id, userId: dto.assignee_id, type: NotificationType.ASSIGNMENT, title: 'An opportunity was assigned to you', body: tracking.opportunity.title, opportunityId, email: true });
            }
        }
        const { opportunity, ...rest } = tracking;
        return rest;
    }

    async decide(org: OrgContext, userId: string, opportunityId: string, dto: BidDecisionDto) {
        this.assertCanEdit(org);
        await this.assertExists(opportunityId);
        const workflow = dto.decision === BidDecision.BID ? WorkflowStatus.BID : dto.decision === BidDecision.NO_BID ? WorkflowStatus.NO_BID : WorkflowStatus.QUALIFIED;
        const tracking = await this.prisma.opportunityTracking.upsert({
            where: { organization_id_opportunity_id: { organization_id: org.id, opportunity_id: opportunityId } },
            create: { organization_id: org.id, opportunity_id: opportunityId, bid_decision: dto.decision, decided_by_id: userId, decided_at: new Date(), decision_note: dto.note, workflow_status: workflow },
            update: { bid_decision: dto.decision, decided_by_id: userId, decided_at: new Date(), decision_note: dto.note, workflow_status: workflow },
        });
        this.audit.log({ action: AuditActions.BID_DECISION, organizationId: org.id, userId, entityType: 'opportunity', entityId: opportunityId, metadata: { decision: dto.decision, note: dto.note ?? null } });
        return tracking;
    }

    /** Activity feed: audit entries for this opportunity in the organization. */
    async activity(orgId: string, opportunityId: string) {
        return this.prisma.auditLog.findMany({
            where: { organization_id: orgId, entity_id: opportunityId },
            orderBy: { created_at: 'desc' },
            take: 50,
            include: { user: { select: { id: true, full_name: true, email: true } } },
        });
    }

    private withStaleness<T extends { source_data_version: string } | null>(analysis: T, currentVersion: string) {
        return analysis ? { ...analysis, is_stale: analysis.source_data_version !== currentVersion } : null;
    }

    private assertCanEdit(org: OrgContext) {
        if (!hasOrgRole(org.role, OrgRole.MEMBER)) throw new ForbiddenException('Viewers cannot modify opportunities');
    }

    private async assertExists(id: string) {
        const exists = await this.prisma.opportunity.findUnique({ where: { id }, select: { id: true } });
        if (!exists) throw new NotFoundException('Opportunity not found');
    }
}
