import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { NotificationChannel, NotificationType, OrgRole, Prisma, ScheduleFrequency, SearchVisibility } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { OrgContext, hasOrgRole } from '@/shared/interfaces/org-context.interface';
import { ZodValidationPipe, parseQuery } from '@/shared/pipes/zod.validation.pipe';
import { OpportunitiesService } from '@/modules/opportunities/opportunities.service';
import { OpportunityQuerySchema } from '@/modules/opportunities/dto/opportunity-query.schema';
import { ConsultationsService } from '@/modules/market/services/consultations.service';
import { HistoricalService } from '@/modules/market/services/historical.service';
import { ConsultationQuerySchema, HistoricalQuerySchema } from '@/modules/market/dto/market-query.schema';
import { NotificationsService } from '@/modules/notifications/notifications.service';
import { FilterBuilderService } from '@/modules/filters/filter-builder.service';
import { CreateSavedSearchDto, SavedSearchScope, UpdateSavedSearchDto } from './dto/saved-search.dto';

const DAY_MS = 86_400_000;

/** Reusable queries (spec §35): run manually or on a schedule, notify, share within organization. */
@Injectable()
export class SavedSearchesService {
    private readonly logger = new Logger(SavedSearchesService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly opportunities: OpportunitiesService,
        private readonly consultations: ConsultationsService,
        private readonly historical: HistoricalService,
        private readonly notifications: NotificationsService,
        private readonly filters: FilterBuilderService,
    ) {}

    list(orgId: string, userId: string, projectId?: string) {
        return this.prisma.savedSearch.findMany({
            where: { organization_id: orgId, OR: [{ created_by_id: userId }, { visibility: SearchVisibility.ORGANIZATION }], ...(projectId && { project_id: projectId }) },
            include: { created_by: { select: { id: true, full_name: true, email: true } }, project: { select: { id: true, name: true } } },
            orderBy: { updated_at: 'desc' },
        });
    }

    async create(org: OrgContext, userId: string, dto: CreateSavedSearchDto) {
        this.assertMember(org);
        if (dto.project_id) await this.assertProject(org.id, dto.project_id);
        const query = this.validateQuery(dto.scope, dto.query);
        return this.prisma.savedSearch.create({
            data: { ...dto, query: query as Prisma.InputJsonValue, organization_id: org.id, created_by_id: userId },
        });
    }

    async update(org: OrgContext, userId: string, id: string, dto: UpdateSavedSearchDto) {
        const search = await this.getEditable(org, userId, id);
        if (dto.project_id) await this.assertProject(org.id, dto.project_id);
        const query = dto.query ? this.validateQuery((dto.scope ?? search.scope) as SavedSearchScope, dto.query) : undefined;
        return this.prisma.savedSearch.update({ where: { id }, data: { ...dto, ...(query && { query: query as Prisma.InputJsonValue }) } });
    }

    async remove(org: OrgContext, userId: string, id: string) {
        await this.getEditable(org, userId, id);
        await this.prisma.savedSearch.delete({ where: { id } });
        return { success: true };
    }

    async run(orgId: string, userId: string, id: string, page = 1, limit = 25) {
        const search = await this.prisma.savedSearch.findFirst({ where: { id, organization_id: orgId, OR: [{ created_by_id: userId }, { visibility: SearchVisibility.ORGANIZATION }] } });
        if (!search) throw new NotFoundException('Saved search not found');
        const result = await this.execute(search.scope as SavedSearchScope, search.query as Record<string, unknown>, orgId, userId, page, limit);
        if (page === 1) {
            await this.prisma.savedSearch.update({ where: { id }, data: { last_run_at: new Date(), last_result_count: result.pagination.total, last_result_ids: result.data.map((r: any) => r.id).slice(0, 100) } });
        }
        return { search: { id: search.id, name: search.name, scope: search.scope, query: search.query }, ...result };
    }

    /** Scheduled runs: notify owners about results not seen in the previous run. */
    async runScheduled() {
        const now = Date.now();
        const due = await this.prisma.savedSearch.findMany({
            where: {
                schedule: { not: ScheduleFrequency.NONE },
                OR: [{ last_run_at: null }, { schedule: ScheduleFrequency.DAILY, last_run_at: { lt: new Date(now - DAY_MS + 5 * 60_000) } }, { schedule: ScheduleFrequency.WEEKLY, last_run_at: { lt: new Date(now - 7 * DAY_MS + 5 * 60_000) } }],
            },
            take: 200,
        });
        for (const search of due) {
            try {
                const result = await this.execute(search.scope as SavedSearchScope, search.query as Record<string, unknown>, search.organization_id, search.created_by_id, 1, 50);
                const previous = new Set(search.last_result_ids);
                const fresh = result.data.filter((r: any) => !previous.has(r.id));
                await this.prisma.savedSearch.update({ where: { id: search.id }, data: { last_run_at: new Date(), last_result_count: result.pagination.total, last_result_ids: result.data.map((r: any) => r.id).slice(0, 100) } });
                if (search.notify && fresh.length && search.last_run_at) {
                    await this.notifications.notifyUser({
                        organizationId: search.organization_id,
                        userId: search.created_by_id,
                        type: NotificationType.SAVED_SEARCH_RESULTS,
                        title: `${fresh.length} new result${fresh.length === 1 ? '' : 's'} for "${search.name}"`,
                        body: fresh.slice(0, 3).map((r: any) => r.title).join(' · '),
                        data: { saved_search_id: search.id, items: fresh.slice(0, 20).map((r: any) => ({ id: r.id, label: r.title, kind: search.scope === 'consultations' ? 'consultation' : 'opportunity' })) },
                        email: true,
                    });
                }
            } catch (error) {
                this.logger.warn(`Scheduled saved search ${search.id} failed: ${error.message}`);
            }
        }
        return { processed: due.length, channel: NotificationChannel.IN_APP };
    }

    private async execute(scope: SavedSearchScope, query: Record<string, unknown>, orgId: string, userId: string, page: number, limit: number): Promise<{ data: any[]; pagination: any }> {
        const params = { ...query, page: String(page), limit: String(limit) };
        switch (scope) {
            case 'consultations':
                return this.consultations.findAll(orgId, parseQuery(ConsultationQuerySchema, params));
            case 'historical':
                return this.historical.contracts(orgId, parseQuery(HistoricalQuerySchema, params));
            default:
                return this.opportunities.findAll(orgId, userId, parseQuery(OpportunityQuerySchema, params));
        }
    }

    private validateQuery(scope: SavedSearchScope, query: Record<string, unknown>): Record<string, unknown> {
        const cleaned = Object.fromEntries(Object.entries(query ?? {}).filter(([k, v]) => v !== undefined && v !== null && v !== '' && !['page', 'limit'].includes(k)));
        const stringified = Object.fromEntries(Object.entries(cleaned).map(([k, v]) => [k, Array.isArray(v) ? v.join(',') : typeof v === 'object' ? JSON.stringify(v) : String(v)]));
        try {
            const schema = scope === 'consultations' ? ConsultationQuerySchema : scope === 'historical' ? HistoricalQuerySchema : OpportunityQuerySchema;
            new ZodValidationPipe(schema).transform(stringified);
            if (stringified.filter) this.filters.parse(stringified.filter);
        } catch (error) {
            throw new BadRequestException({ message: 'Invalid saved search query', details: error?.response ?? error.message });
        }
        return stringified;
    }

    private async getEditable(org: OrgContext, userId: string, id: string) {
        const search = await this.prisma.savedSearch.findFirst({ where: { id, organization_id: org.id } });
        if (!search) throw new NotFoundException('Saved search not found');
        if (search.created_by_id !== userId && !hasOrgRole(org.role, OrgRole.ADMIN)) throw new ForbiddenException('Only the owner or an admin can modify this saved search');
        return search;
    }

    private assertMember(org: OrgContext) {
        if (!hasOrgRole(org.role, OrgRole.MEMBER)) throw new ForbiddenException('Viewers have read-only access');
    }

    private async assertProject(orgId: string, projectId: string) {
        const project = await this.prisma.project.findFirst({ where: { id: projectId, organization_id: orgId }, select: { id: true } });
        if (!project) throw new BadRequestException('Project not found in this organization');
    }
}
