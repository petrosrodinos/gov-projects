import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { FilterBuilderService } from '@/modules/filters/filter-builder.service';
import { normalizeText, cpvPrefix } from '@/shared/utils/text/text.utils';

export interface MarketScope {
    cpvPrefixes: string[];
    regions: string[];
    keywords: string[];
    authorityIds: string[];
}

/**
 * Translates a project (or explicit query params) into a market scope (CPV prefixes,
 * regions, keywords) and builds equivalent where clauses for historical datasets.
 * Lets every analytics view be filtered by project (spec §22).
 */
@Injectable()
export class MarketScopeService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly filters: FilterBuilderService,
    ) {}

    async resolve(orgId: string, input: { project_id?: string; cpv?: string[]; region?: string[]; authority_id?: string[]; q?: string }): Promise<MarketScope> {
        const scope: MarketScope = {
            cpvPrefixes: (input.cpv ?? []).map((c) => (c.includes('-') ? cpvPrefix(c) : c)),
            regions: input.region ?? [],
            keywords: input.q ? [input.q] : [],
            authorityIds: input.authority_id ?? [],
        };
        if (input.project_id) {
            const project = await this.prisma.project.findFirst({ where: { id: input.project_id, organization_id: orgId }, include: { filters: { where: { is_active: true } } } });
            if (!project) throw new NotFoundException('Project not found');
            for (const f of project.filters) {
                const c = this.filters.collect(this.filters.parse(f.definition));
                scope.cpvPrefixes.push(...c.cpvs.map(cpvPrefix), ...c.cpvTrees.map(cpvPrefix));
                scope.regions.push(...c.regions);
                if (!c.cpvs.length && !c.cpvTrees.length) scope.keywords.push(...c.keywords.slice(0, 5));
            }
        }
        scope.cpvPrefixes = Array.from(new Set(scope.cpvPrefixes.filter(Boolean)));
        scope.regions = Array.from(new Set(scope.regions));
        return scope;
    }

    /**
     * CPV prefix matching on arrays isn't index-friendly, so exact 8-digit prefixes use the
     * GIN overlap and shorter prefixes are resolved to concrete codes via the CPV table.
     */
    async expandCpvCodes(prefixes: string[]): Promise<string[]> {
        if (!prefixes.length) return [];
        const rows = await this.prisma.cpv.findMany({ where: { OR: prefixes.map((p) => ({ digits: { startsWith: p } })) }, select: { code: true }, take: 5000 });
        return rows.map((r) => r.code);
    }

    async contractWhere(scope: MarketScope, extra: Prisma.ContractWhereInput = {}): Promise<Prisma.ContractWhereInput> {
        const codes = await this.expandCpvCodes(scope.cpvPrefixes);
        return {
            cancelled: false,
            ...(codes.length && { cpv_codes: { hasSome: codes } }),
            ...(scope.regions.length && { region_code: { in: scope.regions } }),
            ...(scope.authorityIds.length && { authority_id: { in: scope.authorityIds } }),
            ...(scope.keywords.length && { OR: scope.keywords.map((k) => ({ normalized_title: { contains: normalizeText(k) } })) }),
            ...extra,
        };
    }

    async awardWhere(scope: MarketScope, extra: Prisma.AwardWhereInput = {}): Promise<Prisma.AwardWhereInput> {
        const codes = await this.expandCpvCodes(scope.cpvPrefixes);
        return {
            cancelled: false,
            ...(codes.length && { cpv_codes: { hasSome: codes } }),
            ...(scope.regions.length && { region_code: { in: scope.regions } }),
            ...(scope.authorityIds.length && { authority_id: { in: scope.authorityIds } }),
            ...(scope.keywords.length && { OR: scope.keywords.map((k) => ({ normalized_title: { contains: normalizeText(k) } })) }),
            ...extra,
        };
    }

    async paymentWhere(scope: MarketScope, extra: Prisma.PaymentWhereInput = {}): Promise<Prisma.PaymentWhereInput> {
        const codes = await this.expandCpvCodes(scope.cpvPrefixes);
        return {
            cancelled: false,
            ...(codes.length && { cpv_codes: { hasSome: codes } }),
            ...(scope.regions.length && { region_code: { in: scope.regions } }),
            ...(scope.authorityIds.length && { authority_id: { in: scope.authorityIds } }),
            ...(scope.keywords.length && { OR: scope.keywords.map((k) => ({ title: { contains: k, mode: 'insensitive' as const } })) }),
            ...extra,
        };
    }

    /** CPV prefix (e.g. "45" or "452") → code and English label (Greek when English is missing). */
    async cpvLabels(prefixes: string[]): Promise<Map<string, { code: string; label: string }>> {
        const map = new Map<string, { code: string; label: string }>();
        if (!prefixes.length) return map;
        const rows = await this.prisma.cpv.findMany({ where: { digits: { in: prefixes.map((p) => p.padEnd(8, '0')) } }, select: { code: true, digits: true, description_en: true, description_el: true } });
        rows.forEach((r) => {
            const prefix = prefixes.find((p) => p.padEnd(8, '0') === r.digits);
            if (prefix) map.set(prefix, { code: r.code, label: r.description_en ?? r.description_el });
        });
        return map;
    }

    async opportunityWhere(scope: MarketScope, extra: Prisma.OpportunityWhereInput = {}): Promise<Prisma.OpportunityWhereInput> {
        const codes = await this.expandCpvCodes(scope.cpvPrefixes);
        return {
            ...(codes.length && { cpv_codes: { hasSome: codes } }),
            ...(scope.regions.length && { region_code: { in: scope.regions } }),
            ...(scope.authorityIds.length && { authority_id: { in: scope.authorityIds } }),
            ...(scope.keywords.length && { OR: scope.keywords.map((k) => ({ normalized_title: { contains: normalizeText(k) } })) }),
            ...extra,
        };
    }
}
