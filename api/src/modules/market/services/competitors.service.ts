import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { RedisService } from '@/core/databases/redis/redis.service';
import { stableHash } from '@/shared/utils/text/hash.utils';
import { cpvPrefix } from '@/shared/utils/text/text.utils';
import { mean, round } from '@/shared/utils/text/stats.utils';
import type { CompetitorQueryType } from '../dto/market-query.schema';
import { MarketScopeService } from './market-scope.service';

const DAY_MS = 86_400_000;

/**
 * Competitor intelligence (spec §23): who wins similar competitions. Only lawfully public
 * contracting data is exposed (supplier name, public awards/contracts); VAT numbers and
 * other identifiers of potentially natural persons are not returned.
 */
@Injectable()
export class CompetitorsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly redis: RedisService,
        private readonly scope: MarketScopeService,
    ) {}

    async topSuppliers(orgId: string, q: CompetitorQueryType) {
        const key = `competitors:${orgId}:${stableHash(q)}`;
        return this.redis.remember(key, 1800, async () => {
            let cpv = q.cpv ?? [];
            if (q.opportunity_id) {
                const opp = await this.prisma.opportunity.findUnique({ where: { id: q.opportunity_id }, select: { cpv_codes: true } });
                if (!opp) throw new NotFoundException('Opportunity not found');
                cpv = [...cpv, ...opp.cpv_codes.map((c) => cpvPrefix(c).slice(0, 5))];
            }
            const scope = await this.scope.resolve(orgId, { project_id: q.project_id, cpv, region: q.region });
            const since = new Date(Date.now() - q.months * 30 * DAY_MS);
            const [contractWhere, awardWhere] = await Promise.all([
                this.scope.contractWhere(scope, { signed_date: { gte: since }, contract_value: { gt: 0 } }),
                this.scope.awardWhere(scope, { award_date: { gte: since }, award_value: { gt: 0 } }),
            ]);
            const [contracts, awards] = await Promise.all([
                this.prisma.contract.findMany({ where: contractWhere, select: { id: true, title: true, contract_value: true, signed_date: true, cpv_codes: true, authority: { select: { id: true, name: true } }, suppliers: { select: { supplier: { select: { id: true, name: true } } } } }, take: 30_000 }),
                this.prisma.award.findMany({ where: awardWhere, select: { id: true, title: true, award_value: true, award_date: true, cpv_codes: true, authority: { select: { id: true, name: true } }, suppliers: { select: { supplier: { select: { id: true, name: true } } } } }, take: 30_000 }),
            ]);

            type Win = { id: string; type: 'contract' | 'award'; title: string; value: number; date: Date | null; authority: string | null };
            const groups = new Map<string, { supplier: { id: string; name: string }; wins: Win[]; cpvs: Map<string, number>; authorities: Map<string, { id: string; name: string; count: number }> }>();
            const add = (supplier: { id: string; name: string }, win: Win, cpvs: string[], authority: { id: string; name: string } | null) => {
                const g = groups.get(supplier.id) ?? { supplier, wins: [], cpvs: new Map(), authorities: new Map() };
                g.wins.push(win);
                cpvs.slice(0, 3).forEach((c) => g.cpvs.set(c, (g.cpvs.get(c) ?? 0) + 1));
                if (authority) {
                    const a = g.authorities.get(authority.id) ?? { ...authority, count: 0 };
                    a.count++;
                    g.authorities.set(authority.id, a);
                }
                groups.set(supplier.id, g);
            };
            contracts.forEach((c) => c.suppliers.forEach((s) => add(s.supplier, { id: c.id, type: 'contract', title: c.title, value: c.contract_value!, date: c.signed_date, authority: c.authority?.name ?? null }, c.cpv_codes, c.authority)));
            awards.forEach((a) => a.suppliers.forEach((s) => add(s.supplier, { id: a.id, type: 'award', title: a.title, value: a.award_value!, date: a.award_date, authority: a.authority?.name ?? null }, a.cpv_codes, a.authority)));

            const ranked = [...groups.values()]
                .map((g) => {
                    const values = g.wins.map((w) => w.value);
                    return {
                        supplier: g.supplier,
                        awards: g.wins.length,
                        total_value: round(values.reduce((s, v) => s + v, 0)),
                        average_value: round(mean(values)),
                        relevant_cpvs: [...g.cpvs.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([code]) => code),
                        relevant_authorities: [...g.authorities.values()].sort((a, b) => b.count - a.count).slice(0, 5),
                        recent_wins: g.wins.sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0)).slice(0, 5),
                    };
                })
                .sort((a, b) => b.awards - a.awards || (b.total_value ?? 0) - (a.total_value ?? 0))
                .slice(0, q.limit);

            return { months: q.months, scope: { cpv_prefixes: scope.cpvPrefixes, regions: scope.regions }, records_analyzed: contracts.length + awards.length, suppliers: ranked };
        });
    }

    async supplierProfile(id: string) {
        const supplier = await this.prisma.supplier.findUnique({ where: { id }, select: { id: true, name: true, country_code: true, nuts_code: true, created_at: true } });
        if (!supplier) throw new NotFoundException('Supplier not found');
        const [contracts, awards, contractAgg, awardAgg] = await Promise.all([
            this.prisma.contract.findMany({ where: { suppliers: { some: { supplier_id: id } }, cancelled: false }, orderBy: { signed_date: 'desc' }, take: 25, select: { id: true, reference_number: true, title: true, contract_value: true, signed_date: true, cpv_codes: true, official_url: true, authority: { select: { id: true, name: true } } } }),
            this.prisma.award.findMany({ where: { suppliers: { some: { supplier_id: id } }, cancelled: false }, orderBy: { award_date: 'desc' }, take: 25, select: { id: true, reference_number: true, title: true, award_value: true, award_date: true, cpv_codes: true, official_url: true, authority: { select: { id: true, name: true } } } }),
            this.prisma.contract.aggregate({ where: { suppliers: { some: { supplier_id: id } }, cancelled: false }, _count: true, _sum: { contract_value: true }, _avg: { contract_value: true } }),
            this.prisma.award.aggregate({ where: { suppliers: { some: { supplier_id: id } }, cancelled: false }, _count: true, _sum: { award_value: true } }),
        ]);
        const authorities = new Map<string, { id: string; name: string; count: number }>();
        [...contracts, ...awards].forEach((r) => {
            if (!r.authority) return;
            const a = authorities.get(r.authority.id) ?? { ...r.authority, count: 0 };
            a.count++;
            authorities.set(r.authority.id, a);
        });
        return {
            ...supplier,
            stats: { contracts: contractAgg._count, total_contract_value: round(contractAgg._sum.contract_value ?? 0), average_contract: round(contractAgg._avg.contract_value ?? null), awards: awardAgg._count, total_award_value: round(awardAgg._sum.award_value ?? 0) },
            top_authorities: [...authorities.values()].sort((a, b) => b.count - a.count).slice(0, 10),
            recent_contracts: contracts,
            recent_awards: awards,
        };
    }

    async authorityProfile(id: string) {
        const authority = await this.prisma.authority.findUnique({ where: { id } });
        if (!authority) throw new NotFoundException('Authority not found');
        const [active, contracts, agg, upcoming] = await Promise.all([
            this.prisma.opportunity.findMany({ where: { authority_id: id, status: 'ACTIVE' }, orderBy: { submission_deadline: 'asc' }, take: 20, select: { id: true, title: true, status: true, estimated_value: true, submission_deadline: true, cpv_codes: true } }),
            this.prisma.contract.findMany({ where: { authority_id: id, cancelled: false }, orderBy: { signed_date: 'desc' }, take: 25, select: { id: true, reference_number: true, title: true, contract_value: true, signed_date: true, cpv_codes: true, official_url: true, suppliers: { select: { supplier: { select: { id: true, name: true } } } } } }),
            this.prisma.contract.aggregate({ where: { authority_id: id, cancelled: false }, _count: true, _sum: { contract_value: true }, _avg: { contract_value: true } }),
            this.prisma.opportunity.count({ where: { authority_id: id, status: 'UPCOMING' } }),
        ]);
        return {
            ...authority,
            stats: { contracts: agg._count, total_spending: round(agg._sum.contract_value ?? 0), average_procurement: round(agg._avg.contract_value ?? null), upcoming_requests: upcoming, active_tenders: active.length },
            active_opportunities: active,
            recent_contracts: contracts.map(({ suppliers, ...c }) => ({ ...c, suppliers: suppliers.map((s) => s.supplier) })),
        };
    }
}
