import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, ProcurementStage, ProcurementStatus } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { RedisService } from '@/core/databases/redis/redis.service';
import { paginate, skipTake } from '@/shared/utils/pagination/pagination.utils';
import { savedByOrganization, savedSelect, withIsSaved } from '@/modules/saved-items/utils/saved-items.utils';
import { stableHash } from '@/shared/utils/text/hash.utils';
import { mean, median, percentile, round } from '@/shared/utils/text/stats.utils';
import type { HistoricalQueryType, HistoricalStatsQueryType } from '../dto/market-query.schema';
import { MarketScopeService } from './market-scope.service';

const SUPPLIER_SELECT = { suppliers: { select: { supplier: { select: { id: true, name: true } } } } } as const;
const STATS_SAMPLE_LIMIT = 50_000;
const STATS_CACHE_TTL = 1800;
const AWARD_COVERAGE_GRACE_DAYS = 45;
/** Source data contains typo dates (e.g. year 0202); anything earlier is ignored for timelines and coverage. */
const MIN_PLAUSIBLE_DATE = new Date('2000-01-01');

/** Sorted monthly series with empty months zero-filled, from the first month with data up to `end` (default: current month). */
const fillMonths = (byPeriod: Map<string, { period: string; count: number; total: number }>, end?: Date | string | null) => {
    const periods = [...byPeriod.keys()].sort();
    if (!periods.length) return [];
    const last = (end ? new Date(end) : new Date()).toISOString().slice(0, 7);
    const out: { period: string; count: number; total: number }[] = [];
    let [y, m] = periods[0].split('-').map(Number);
    const stop = last > periods[periods.length - 1] ? last : periods[periods.length - 1];
    for (let guard = 0; guard < 1200; guard++) {
        const period = `${y}-${String(m).padStart(2, '0')}`;
        if (period > stop) break;
        out.push(byPeriod.get(period) ?? { period, count: 0, total: 0 });
        if (++m > 12) {
            m = 1;
            y++;
        }
    }
    return out;
};

/** Historical competition explorer (spec §21): awards, contracts, payments and statistics. */
@Injectable()
export class HistoricalService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly redis: RedisService,
        private readonly scope: MarketScopeService,
    ) {}

    private async contractWhere(orgId: string, q: HistoricalQueryType): Promise<Prisma.ContractWhereInput> {
        const scope = await this.scope.resolve(orgId, q);
        return this.scope.contractWhere(scope, {
            ...(q.supplier_id && { suppliers: { some: { supplier_id: q.supplier_id } } }),
            ...((q.min_value !== undefined || q.max_value !== undefined) && { contract_value: { ...(q.min_value !== undefined && { gte: q.min_value }), ...(q.max_value !== undefined && { lte: q.max_value }) } }),
            ...((q.date_from || q.date_to) && { signed_date: { ...(q.date_from && { gte: q.date_from }), ...(q.date_to && { lte: q.date_to }) } }),
            ...(q.procedure_type?.length && { procedure_type: { in: q.procedure_type } }),
            ...(q.contract_type?.length && { contract_type: { in: q.contract_type } }),
            ...(q.saved && savedByOrganization(orgId)),
        });
    }

    private async awardWhere(orgId: string, q: HistoricalQueryType): Promise<Prisma.AwardWhereInput> {
        const scope = await this.scope.resolve(orgId, q);
        return this.scope.awardWhere(scope, {
            ...(q.supplier_id && { suppliers: { some: { supplier_id: q.supplier_id } } }),
            ...((q.min_value !== undefined || q.max_value !== undefined) && { award_value: { ...(q.min_value !== undefined && { gte: q.min_value }), ...(q.max_value !== undefined && { lte: q.max_value }) } }),
            ...((q.date_from || q.date_to) && { award_date: { ...(q.date_from && { gte: q.date_from }), ...(q.date_to && { lte: q.date_to }) } }),
            ...(q.procedure_type?.length && { procedure_type: { in: q.procedure_type } }),
            ...(q.contract_type?.length && { contract_type: { in: q.contract_type } }),
            ...(q.saved && savedByOrganization(orgId)),
        });
    }

    async contracts(orgId: string, q: HistoricalQueryType) {
        const where = await this.contractWhere(orgId, q);
        const orderBy: Prisma.ContractOrderByWithRelationInput = q.order_by === 'value' ? { contract_value: { sort: q.order_direction, nulls: 'last' } } : { signed_date: { sort: q.order_direction, nulls: 'last' } };
        const [items, total] = await Promise.all([
            this.prisma.contract.findMany({
                where,
                orderBy: [orderBy, { id: 'asc' }],
                ...skipTake(q.page, q.limit),
                select: { id: true, reference_number: true, title: true, contract_value: true, contract_value_with_vat: true, estimated_value: true, signed_date: true, start_date: true, end_date: true, bids_submitted: true, procedure_type: true, contract_type: true, cpv_codes: true, region_code: true, official_url: true, opportunity_id: true, retrieved_at: true, source_code: true, authority: { select: { id: true, name: true } }, ...SUPPLIER_SELECT, ...savedSelect(orgId) },
            }),
            this.prisma.contract.count({ where }),
        ]);
        return paginate(items.map((c) => ({ ...withIsSaved(c), suppliers: c.suppliers.map((s) => s.supplier) })), total, q.page, q.limit);
    }

    async awards(orgId: string, q: HistoricalQueryType) {
        const where = await this.awardWhere(orgId, q);
        const orderBy: Prisma.AwardOrderByWithRelationInput = q.order_by === 'value' ? { award_value: { sort: q.order_direction, nulls: 'last' } } : { award_date: { sort: q.order_direction, nulls: 'last' } };
        const [items, total] = await Promise.all([
            this.prisma.award.findMany({
                where,
                orderBy: [orderBy, { id: 'asc' }],
                ...skipTake(q.page, q.limit),
                select: { id: true, reference_number: true, title: true, award_value: true, award_value_with_vat: true, budget: true, award_date: true, procedure_type: true, contract_type: true, cpv_codes: true, region_code: true, official_url: true, document_url: true, opportunity_id: true, retrieved_at: true, source_code: true, authority: { select: { id: true, name: true } }, ...SUPPLIER_SELECT, ...savedSelect(orgId) },
            }),
            this.prisma.award.count({ where }),
        ]);
        return paginate(items.map((a) => ({ ...withIsSaved(a), suppliers: a.suppliers.map((s) => s.supplier) })), total, q.page, q.limit);
    }

    async payments(orgId: string, q: HistoricalQueryType) {
        const scope = await this.scope.resolve(orgId, q);
        const codes = await this.scope.expandCpvCodes(scope.cpvPrefixes);
        const where: Prisma.PaymentWhereInput = {
            cancelled: false,
            ...(codes.length && { cpv_codes: { hasSome: codes } }),
            ...(scope.authorityIds.length && { authority_id: { in: scope.authorityIds } }),
            ...(scope.regions.length && { region_code: { in: scope.regions } }),
            ...(q.supplier_id && { supplier_id: q.supplier_id }),
            ...(q.q && { title: { contains: q.q, mode: 'insensitive' } }),
            ...((q.min_value !== undefined || q.max_value !== undefined) && { amount: { ...(q.min_value !== undefined && { gte: q.min_value }), ...(q.max_value !== undefined && { lte: q.max_value }) } }),
            ...((q.date_from || q.date_to) && { payment_date: { ...(q.date_from && { gte: q.date_from }), ...(q.date_to && { lte: q.date_to }) } }),
        };
        const [items, total] = await Promise.all([
            this.prisma.payment.findMany({
                where,
                orderBy: [q.order_by === 'value' ? { amount: { sort: q.order_direction, nulls: 'last' } } : { payment_date: { sort: q.order_direction, nulls: 'last' } }, { id: 'asc' }],
                ...skipTake(q.page, q.limit),
                select: { id: true, reference_number: true, title: true, amount: true, amount_with_vat: true, payment_date: true, contract_reference: true, award_reference: true, cpv_codes: true, official_url: true, retrieved_at: true, source_code: true, authority: { select: { id: true, name: true } }, supplier: { select: { id: true, name: true } } },
            }),
            this.prisma.payment.count({ where }),
        ]);
        return paginate(items, total, q.page, q.limit);
    }

    async contract(id: string, orgId: string) {
        const contract = await this.prisma.contract.findUnique({
            where: { id },
            include: { authority: true, ...SUPPLIER_SELECT, payments: { select: { id: true, reference_number: true, amount: true, payment_date: true, official_url: true } }, opportunity: { select: { id: true, title: true, status: true } }, source_records: { select: { source_record_id: true, source_url: true, retrieved_at: true, dataset: true, source: { select: { code: true, name: true } } } }, ...savedSelect(orgId) },
        });
        if (!contract) throw new NotFoundException('Contract not found');
        return { ...withIsSaved(contract), suppliers: contract.suppliers.map((s) => s.supplier) };
    }

    async award(id: string, orgId: string) {
        const award = await this.prisma.award.findUnique({
            where: { id },
            include: { authority: true, ...SUPPLIER_SELECT, opportunity: { select: { id: true, title: true, status: true } }, source_records: { select: { source_record_id: true, source_url: true, retrieved_at: true, dataset: true, source: { select: { code: true, name: true } } } }, ...savedSelect(orgId) },
        });
        if (!award) throw new NotFoundException('Award not found');
        return { ...withIsSaved(award), suppliers: award.suppliers.map((s) => s.supplier) };
    }

    /** Aggregates for the current historical query (count, average, median, quartiles, winners, timeline, award rate). */
    async stats(orgId: string, q: HistoricalStatsQueryType) {
        const key = `historical-stats:${orgId}:${stableHash(q)}`;
        return this.redis.remember(key, STATS_CACHE_TTL, async () => {
            const isContracts = q.dataset === 'contracts';
            const rows: { value: number; budget: number | null; date: Date | null; authority_id: string | null; suppliers: { id: string; name: string }[] }[] = isContracts
                ? (
                      await this.prisma.contract.findMany({
                          where: { ...(await this.contractWhere(orgId, q)), contract_value: { gt: 0 } },
                          select: { contract_value: true, estimated_value: true, signed_date: true, authority_id: true, ...SUPPLIER_SELECT },
                          orderBy: { signed_date: 'desc' },
                          take: STATS_SAMPLE_LIMIT,
                      })
                  ).map((r) => ({ value: r.contract_value!, budget: r.estimated_value, date: r.signed_date, authority_id: r.authority_id, suppliers: r.suppliers.map((s) => s.supplier) }))
                : (
                      await this.prisma.award.findMany({
                          where: { ...(await this.awardWhere(orgId, q)), award_value: { gt: 0 } },
                          select: { award_value: true, budget: true, award_date: true, authority_id: true, ...SUPPLIER_SELECT },
                          orderBy: { award_date: 'desc' },
                          take: STATS_SAMPLE_LIMIT,
                      })
                  ).map((r) => ({ value: r.award_value!, budget: r.budget, date: r.award_date, authority_id: r.authority_id, suppliers: r.suppliers.map((s) => s.supplier) }));

            const values = rows.map((r) => r.value);
            const ratios = rows.filter((r) => r.budget && r.budget > 0).map((r) => r.value / r.budget!);
            const suppliers = new Map<string, { id: string; name: string; wins: number; total: number }>();
            rows.forEach((r) =>
                r.suppliers.forEach((s) => {
                    const e = suppliers.get(s.id) ?? { id: s.id, name: s.name, wins: 0, total: 0 };
                    e.wins++;
                    e.total += r.value;
                    suppliers.set(s.id, e);
                }),
            );
            const timeline = new Map<string, { period: string; count: number; total: number }>();
            rows.forEach((r) => {
                if (!r.date || r.date < MIN_PLAUSIBLE_DATE) return;
                const period = new Date(r.date).toISOString().slice(0, 7);
                const e = timeline.get(period) ?? { period, count: 0, total: 0 };
                e.count++;
                e.total += r.value;
                timeline.set(period, e);
            });

            // Award rate: share of tenders in scope that reached an award.
            const scope = await this.scope.resolve(orgId, q);
            const tenderWhere = await this.scope.opportunityWhere(scope, { stage: ProcurementStage.TENDER, ...((q.date_from || q.date_to) && { published_at: { ...(q.date_from && { gte: q.date_from }), ...(q.date_to && { lte: q.date_to }) } }) });
            const [tenders, awarded, tenderSpan, awardSpan] = await Promise.all([
                this.prisma.opportunity.count({ where: tenderWhere }),
                this.prisma.opportunity.count({ where: { ...tenderWhere, status: { in: [ProcurementStatus.AWARDED, ProcurementStatus.CONTRACTED, ProcurementStatus.PAID] } } }),
                this.prisma.opportunity.aggregate({ where: tenderWhere, _min: { published_at: true } }),
                this.prisma.award.aggregate({ where: { award_date: { gte: MIN_PLAUSIBLE_DATE } }, _min: { award_date: true } }),
            ]);
            // Awards are ingested incrementally; if they start well after the first tender in scope the rate is understated, not real.
            const tendersFrom = tenderSpan._min.published_at;
            const awardsFrom = awardSpan._min.award_date;
            const partial = !!tendersFrom && (!awardsFrom || awardsFrom.getTime() - tendersFrom.getTime() > AWARD_COVERAGE_GRACE_DAYS * 86_400_000);

            return {
                dataset: q.dataset,
                count: values.length,
                sampled: values.length >= STATS_SAMPLE_LIMIT,
                total_value: round(values.reduce((s, v) => s + v, 0)),
                average: round(mean(values)),
                median: round(median(values)),
                p25: round(percentile(values, 25)),
                p75: round(percentile(values, 75)),
                minimum: values.length ? Math.min(...values) : null,
                maximum: values.length ? Math.max(...values) : null,
                budget_vs_final: {
                    records_with_budget: ratios.length,
                    median_ratio: round(median(ratios), 3),
                    below_budget: ratios.filter((r) => r < 0.999).length,
                    above_budget: ratios.filter((r) => r > 1.001).length,
                },
                award_rate: { tenders, awarded, rate: tenders ? round(awarded / tenders, 3) : null, partial, awards_from: awardsFrom },
                distinct_authorities: new Set(rows.map((r) => r.authority_id).filter(Boolean)).size,
                top_suppliers: [...suppliers.values()].sort((a, b) => b.wins - a.wins || b.total - a.total).slice(0, 10),
                timeline: fillMonths(timeline, q.date_to),
                generated_at: new Date(),
            };
        });
    }
}
