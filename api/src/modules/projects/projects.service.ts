import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { MatchStatus, OrgRole, Prisma, ProcurementStatus, ProjectStatus } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { OrgContext, hasOrgRole } from '@/shared/interfaces/org-context.interface';
import { paginate, skipTake } from '@/shared/utils/pagination/pagination.utils';
import { FilterBuilderService } from '@/modules/filters/filter-builder.service';
import { AuditActions, AuditService } from '@/modules/audit/audit.service';
import { MatchingService } from '@/modules/matching/matching.service';
import { NotificationRulesService } from '@/modules/notifications/notification-rules.service';
import { opportunityListSelect, toOpportunityListItem } from '@/modules/opportunities/utils/opportunity.selects';
import { CreateProjectDto, ProjectFilterInputDto } from './dto/create-project.dto';
import { UpdateProjectDto, UpdateProjectFilterDto } from './dto/update-project.dto';
import type { ProjectMatchesQueryType, ProjectQueryType } from './dto/project-query.schema';

@Injectable()
export class ProjectsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly filters: FilterBuilderService,
        private readonly audit: AuditService,
        private readonly matching: MatchingService,
        private readonly rules: NotificationRulesService,
    ) {}

    async findAll(orgId: string, query: ProjectQueryType) {
        const projects = await this.prisma.project.findMany({
            where: {
                organization_id: orgId,
                ...(query.status ? { status: query.status } : { status: { not: ProjectStatus.ARCHIVED } }),
                ...(query.search && { name: { contains: query.search, mode: 'insensitive' } }),
            },
            include: { created_by: { select: { id: true, full_name: true, email: true } }, _count: { select: { filters: true, saved_searches: true } } },
            orderBy: { created_at: 'desc' },
        });
        const stats = await this.matchStats(projects.map((p) => p.id));
        return projects.map((p) => ({ ...p, stats: stats.get(p.id) ?? { total_matches: 0, new_matches: 0, active_matches: 0, high_score_matches: 0 } }));
    }

    async create(org: OrgContext, userId: string, dto: CreateProjectDto) {
        const definition = dto.filter ? this.filters.parse(dto.filter.definition) : null;
        const project = await this.prisma.$transaction(async (tx) => {
            const created = await tx.project.create({
                data: {
                    organization_id: org.id,
                    created_by_id: userId,
                    name: dto.name.trim(),
                    description: dto.description,
                    goals: dto.goals,
                    stages: dto.stages?.length ? dto.stages : undefined,
                    status: dto.status,
                    color: dto.color,
                },
            });
            if (definition) {
                await tx.projectFilter.create({
                    data: { project_id: created.id, name: dto.filter!.name, definition: definition as unknown as Prisma.InputJsonValue, semantic_criteria: dto.filter!.semantic_criteria, is_active: dto.filter!.is_active ?? true },
                });
            }
            return created;
        });

        await this.rules.upsertProjectDefault(org.id, userId, project.id, {
            enabled: dto.notifications?.enabled ?? true,
            channels: dto.notifications?.channels,
            min_score: dto.notifications?.min_score,
            deadline_within_days: dto.notifications?.deadline_within_days,
            min_budget: dto.notifications?.min_budget,
        });
        this.audit.log({ action: AuditActions.PROJECT_CREATED, organizationId: org.id, userId, entityType: 'project', entityId: project.id, metadata: { name: project.name } });
        if (definition) await this.matching.enqueueProject(project.id);
        return this.findOne(org.id, project.id);
    }

    async findOne(orgId: string, id: string) {
        const project = await this.prisma.project.findFirst({
            where: { id, organization_id: orgId },
            include: {
                filters: { orderBy: { created_at: 'asc' } },
                created_by: { select: { id: true, full_name: true, email: true } },
                saved_searches: { select: { id: true, name: true, schedule: true, last_run_at: true, last_result_count: true } },
                notification_rules: { select: { id: true, name: true, events: true, channels: true, min_score: true, deadline_within_days: true, min_budget: true, enabled: true, user_id: true } },
            },
        });
        if (!project) throw new NotFoundException('Project not found');
        const stats = (await this.matchStats([id])).get(id) ?? { total_matches: 0, new_matches: 0, active_matches: 0, high_score_matches: 0 };
        return { ...project, stats };
    }

    async update(org: OrgContext, userId: string, id: string, dto: UpdateProjectDto) {
        const project = await this.assertEditable(org, userId, id);
        const updated = await this.prisma.project.update({ where: { id }, data: { ...dto, name: dto.name?.trim() } });
        this.audit.log({ action: AuditActions.PROJECT_UPDATED, organizationId: org.id, userId, entityType: 'project', entityId: id, metadata: { fields: Object.keys(dto) } });
        if (dto.stages || (dto.status === ProjectStatus.ACTIVE && project.status !== ProjectStatus.ACTIVE)) await this.matching.enqueueProject(id);
        return updated;
    }

    async remove(org: OrgContext, userId: string, id: string) {
        await this.assertEditable(org, userId, id, true);
        await this.prisma.project.delete({ where: { id } });
        this.audit.log({ action: AuditActions.PROJECT_DELETED, organizationId: org.id, userId, entityType: 'project', entityId: id });
        return { success: true };
    }

    async addFilter(org: OrgContext, userId: string, projectId: string, dto: ProjectFilterInputDto) {
        await this.assertEditable(org, userId, projectId);
        const definition = this.filters.parse(dto.definition);
        const filter = await this.prisma.projectFilter.create({
            data: { project_id: projectId, name: dto.name, definition: definition as unknown as Prisma.InputJsonValue, semantic_criteria: dto.semantic_criteria, is_active: dto.is_active ?? true },
        });
        this.audit.log({ action: AuditActions.FILTER_CHANGED, organizationId: org.id, userId, entityType: 'project_filter', entityId: filter.id, metadata: { project_id: projectId, change: 'created', definition } });
        await this.matching.enqueueProject(projectId);
        return filter;
    }

    async updateFilter(org: OrgContext, userId: string, projectId: string, filterId: string, dto: UpdateProjectFilterDto) {
        await this.assertEditable(org, userId, projectId);
        const current = await this.prisma.projectFilter.findFirst({ where: { id: filterId, project_id: projectId } });
        if (!current) throw new NotFoundException('Filter not found');
        const definition = dto.definition ? this.filters.parse(dto.definition) : undefined;
        const filter = await this.prisma.projectFilter.update({
            where: { id: filterId },
            data: {
                name: dto.name,
                semantic_criteria: dto.semantic_criteria,
                is_active: dto.is_active,
                ...(definition && { definition: definition as unknown as Prisma.InputJsonValue }),
                version: { increment: 1 },
            },
        });
        this.audit.log({ action: AuditActions.FILTER_CHANGED, organizationId: org.id, userId, entityType: 'project_filter', entityId: filterId, metadata: { project_id: projectId, change: 'updated', before: current.definition, after: definition ?? current.definition } });
        await this.matching.enqueueProject(projectId);
        return filter;
    }

    async removeFilter(org: OrgContext, userId: string, projectId: string, filterId: string) {
        await this.assertEditable(org, userId, projectId);
        const result = await this.prisma.projectFilter.deleteMany({ where: { id: filterId, project_id: projectId } });
        if (!result.count) throw new NotFoundException('Filter not found');
        this.audit.log({ action: AuditActions.FILTER_CHANGED, organizationId: org.id, userId, entityType: 'project_filter', entityId: filterId, metadata: { project_id: projectId, change: 'deleted' } });
        return { success: true };
    }

    async rematch(orgId: string, projectId: string) {
        await this.findOne(orgId, projectId);
        await this.matching.enqueueProject(projectId);
        return { queued: true };
    }

    async matches(orgId: string, projectId: string, query: ProjectMatchesQueryType) {
        await this.assertExists(orgId, projectId);
        const where: Prisma.OpportunityMatchWhereInput = {
            organization_id: orgId,
            project_id: projectId,
            ...(query.min_score !== undefined && { score: { gte: query.min_score } }),
            ...(query.status ? { status: query.status } : { status: { not: MatchStatus.DISMISSED } }),
            ...(query.active_only && { opportunity: { status: { in: [ProcurementStatus.ACTIVE, ProcurementStatus.UPCOMING] } } }),
        };
        const orderBy: Prisma.OpportunityMatchOrderByWithRelationInput =
            query.order_by === 'deadline'
                ? { opportunity: { submission_deadline: 'asc' } }
                : query.order_by === 'published_at'
                  ? { opportunity: { published_at: 'desc' } }
                  : query.order_by === 'created_at'
                    ? { created_at: 'desc' }
                    : { score: 'desc' };

        const [rows, total] = await Promise.all([
            this.prisma.opportunityMatch.findMany({
                where,
                orderBy: [orderBy, { created_at: 'desc' }],
                ...skipTake(query.page, query.limit),
                select: { id: true, score: true, rule_score: true, ai_score: true, risk_level: true, status: true, generated_by_ai: true, breakdown: true, explanation: true, generated_at: true, opportunity: { select: opportunityListSelect(orgId) } },
            }),
            this.prisma.opportunityMatch.count({ where }),
        ]);
        const data = rows.map(({ opportunity, ...match }) => ({ ...match, opportunity: toOpportunityListItem(opportunity) }));
        return paginate(data, total, query.page, query.limit);
    }

    async updateMatch(orgId: string, projectId: string, matchId: string, status: MatchStatus) {
        const result = await this.prisma.opportunityMatch.updateMany({ where: { id: matchId, project_id: projectId, organization_id: orgId }, data: { status } });
        if (!result.count) throw new NotFoundException('Match not found');
        return { success: true };
    }

    async explainMatch(orgId: string, projectId: string, matchId: string, userId: string) {
        const match = await this.prisma.opportunityMatch.findFirst({ where: { id: matchId, project_id: projectId, organization_id: orgId } });
        if (!match) throw new NotFoundException('Match not found');
        return this.matching.refineWithAi(matchId, { userId });
    }

    private async matchStats(projectIds: string[]) {
        const map = new Map<string, { total_matches: number; new_matches: number; active_matches: number; high_score_matches: number }>();
        if (!projectIds.length) return map;
        const [total, fresh, active, high] = await Promise.all([
            this.prisma.opportunityMatch.groupBy({ by: ['project_id'], where: { project_id: { in: projectIds }, status: { not: MatchStatus.DISMISSED } }, _count: true }),
            this.prisma.opportunityMatch.groupBy({ by: ['project_id'], where: { project_id: { in: projectIds }, status: MatchStatus.NEW }, _count: true }),
            this.prisma.opportunityMatch.groupBy({ by: ['project_id'], where: { project_id: { in: projectIds }, status: { not: MatchStatus.DISMISSED }, opportunity: { status: ProcurementStatus.ACTIVE } }, _count: true }),
            this.prisma.opportunityMatch.groupBy({ by: ['project_id'], where: { project_id: { in: projectIds }, status: { not: MatchStatus.DISMISSED }, score: { gte: 80 } }, _count: true }),
        ]);
        for (const id of projectIds) {
            map.set(id, {
                total_matches: total.find((r) => r.project_id === id)?._count ?? 0,
                new_matches: fresh.find((r) => r.project_id === id)?._count ?? 0,
                active_matches: active.find((r) => r.project_id === id)?._count ?? 0,
                high_score_matches: high.find((r) => r.project_id === id)?._count ?? 0,
            });
        }
        return map;
    }

    private async assertExists(orgId: string, projectId: string) {
        const project = await this.prisma.project.findFirst({ where: { id: projectId, organization_id: orgId }, select: { id: true } });
        if (!project) throw new NotFoundException('Project not found');
    }

    /** Members can edit projects; deleting requires creator or admin. Viewers are read-only. */
    private async assertEditable(org: OrgContext, userId: string, projectId: string, deleting = false) {
        const project = await this.prisma.project.findFirst({ where: { id: projectId, organization_id: org.id } });
        if (!project) throw new NotFoundException('Project not found');
        if (!hasOrgRole(org.role, OrgRole.MEMBER)) throw new ForbiddenException('Viewers cannot modify projects');
        if (deleting && project.created_by_id !== userId && !hasOrgRole(org.role, OrgRole.ADMIN)) throw new ForbiddenException('Only the creator or an admin can delete this project');
        return project;
    }
}
