import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { RedisService } from '@/core/databases/redis/redis.service';
import { NUTS_REGIONS } from '@/shared/config/geography/nuts-regions';
import { normalizeText } from '@/shared/utils/text/text.utils';
import { TechSpecsAdapter } from '@/integrations/procurement/adapters/tech-specs/tech-specs.adapter';

const CPV_SELECT = { code: true, digits: true, parent_code: true, level: true, description_el: true, description_en: true } as const;

/** Reference data: CPV hierarchy & search, regions, authorities/suppliers lookup, sources. */
@Injectable()
export class ReferenceService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly redis: RedisService,
        private readonly techSpecs: TechSpecsAdapter,
    ) {}

    async searchCpv(q: string | undefined, limit: number) {
        const term = (q ?? '').trim();
        if (!term) return this.cpvChildren(null);
        const digits = term.replace(/[^\d]/g, '');
        if (digits.length >= 2 && digits.length === term.replace(/[\s-]/g, '').length) {
            return this.prisma.cpv.findMany({ where: { digits: { startsWith: digits.slice(0, 8) } }, select: CPV_SELECT, orderBy: [{ level: 'asc' }, { code: 'asc' }], take: limit });
        }
        return this.prisma.cpv.findMany({
            where: { OR: [{ description_el: { contains: term, mode: 'insensitive' } }, { description_en: { contains: term, mode: 'insensitive' } }] },
            select: CPV_SELECT,
            orderBy: [{ level: 'asc' }, { code: 'asc' }],
            take: limit,
        });
    }

    async cpvChildren(parent: string | null) {
        const key = `cpv:children:${parent ?? 'root'}`;
        return this.redis.remember(key, 24 * 3600, async () => {
            const rows = await this.prisma.cpv.findMany({
                where: parent ? { parent_code: parent } : { parent_code: null },
                select: { ...CPV_SELECT, _count: { select: { children: true } } },
                orderBy: { code: 'asc' },
            });
            return rows.map(({ _count, ...r }) => ({ ...r, child_count: _count.children }));
        });
    }

    async cpv(code: string) {
        const cpv = await this.prisma.cpv.findUnique({ where: { code }, select: CPV_SELECT });
        if (!cpv) throw new NotFoundException('CPV code not found');
        const ancestors: typeof cpv[] = [];
        let parent = cpv.parent_code;
        for (let i = 0; i < 8 && parent; i++) {
            const row = await this.prisma.cpv.findUnique({ where: { code: parent }, select: CPV_SELECT });
            if (!row) break;
            ancestors.unshift(row);
            parent = row.parent_code;
        }
        return { ...cpv, ancestors, children: await this.cpvChildren(code) };
    }

    lookupCpvs(codes: string[]) {
        if (!codes.length) return [];
        return this.prisma.cpv.findMany({ where: { code: { in: codes.slice(0, 200) } }, select: CPV_SELECT });
    }

    regions(country = 'GR') {
        return NUTS_REGIONS[country.toUpperCase()] ?? [];
    }

    async authorityTypes() {
        return this.redis.remember('ref:authority-types', 6 * 3600, async () => {
            const rows = await this.prisma.authority.groupBy({ by: ['authority_type'], where: { authority_type: { not: null } }, _count: true, orderBy: { _count: { authority_type: 'desc' } } });
            return rows.map((r) => ({ value: r.authority_type!, count: r._count }));
        });
    }

    /** With no `q`/`limit` the full list is returned (cached) so the UI can filter client-side. */
    searchAuthorities(q: string | undefined, limit?: number) {
        const run = () =>
            this.prisma.authority.findMany({
                where: q ? { normalized_name: { contains: normalizeText(q) } } : {},
                select: { id: true, name: true, authority_type: true, region_code: true, city: true },
                orderBy: { name: 'asc' },
                take: limit,
            });
        return q || limit ? run() : this.redis.remember('ref:authorities:all', 3600, run);
    }

    searchSuppliers(q: string | undefined, limit?: number) {
        const run = () =>
            this.prisma.supplier.findMany({
                where: q ? { normalized_name: { contains: normalizeText(q) } } : {},
                select: { id: true, name: true },
                orderBy: { name: 'asc' },
                take: limit,
            });
        return q || limit ? run() : this.redis.remember('ref:suppliers:all', 3600, run);
    }

    sources() {
        return this.prisma.procurementSource.findMany({
            select: { code: true, name: true, description: true, integration_method: true, health: true, last_success_at: true, last_failure_at: true, avg_response_ms: true, error_rate: true, records_retrieved: true, enabled: true, base_url: true },
            orderBy: { name: 'asc' },
        });
    }

    techSpecifications(cpv?: string) {
        return this.techSpecs.search(cpv);
    }
}
