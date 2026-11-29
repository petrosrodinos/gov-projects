import { Injectable } from '@nestjs/common';
import { ProcurementStatus } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { RedisService } from '@/core/databases/redis/redis.service';
import { stableHash } from '@/shared/utils/text/hash.utils';
import { mean, median, round } from '@/shared/utils/text/stats.utils';
import type { AnalyticsQueryType } from '../dto/market-query.schema';
import { MarketScopeService } from './market-scope.service';

const CACHE_TTL = 3600;
const SAMPLE = 60_000;
const DAY_MS = 86_400_000;

interface Row {
    value: number;
    date: Date | null;
    cpv: string[];
    authority_id: string | null;
    supplier_ids: string[];
}

/** Market statistics (spec §22): by CPV, authority, supplier and over time; project-filterable. */
@Injectable()
export class AnalyticsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly redis: RedisService,
        private readonly scope: MarketScopeService,
    ) {}

    private async rows(orgId: string, q: AnalyticsQueryType): Promise<Row[]> {
        const key = `analytics-rows:${orgId}:${stableHash({ m: q.months, p: q.project_id, c: q.cpv, r: q.region })}`;
        return this.redis.remember(key, CACHE_TTL, async () => {
            const scope = await this.scope.resolve(orgId, q);
            const where = await this.scope.contractWhere(scope, { ...(q.months > 0 && { signed_date: { gte: new Date(Date.now() - q.months * 30 * DAY_MS) } }), contract_value: { gt: 0 } });
            const contracts = await this.prisma.contract.findMany({
                where,
                select: { contract_value: true, signed_date: true, cpv_codes: true, authority_id: true, suppliers: { select: { supplier_id: true } } },
                orderBy: { signed_date: 'desc' },
                take: SAMPLE,
            });
            return contracts.map((c) => ({ value: c.contract_value!, date: c.signed_date, cpv: c.cpv_codes, authority_id: c.authority_id, supplier_ids: c.suppliers.map((s) => s.supplier_id) }));
        });
    }

    async overview(orgId: string, q: AnalyticsQueryType) {
        const rows = await this.rows(orgId, q);
        const scope = await this.scope.resolve(orgId, q);
        const activeWhere = await this.scope.opportunityWhere(scope, { status: ProcurementStatus.ACTIVE, submission_deadline: { gt: new Date() } });
        const [active, activeValue, upcoming, consultations] = await Promise.all([
            this.prisma.opportunity.count({ where: activeWhere }),
            this.prisma.opportunity.aggregate({ where: activeWhere, _sum: { estimated_value: true } }),
            this.prisma.opportunity.count({ where: await this.scope.opportunityWhere(scope, { status: ProcurementStatus.UPCOMING }) }),
            this.scope.expandCpvCodes(scope.cpvPrefixes).then((codes) => this.prisma.consultation.count({ where: { status: 'OPEN', ...(codes.length && { cpv_codes: { hasSome: codes } }) } })),
        ]);
        const values = rows.map((r) => r.value);
        return {
            months: q.months,
            contracts: values.length,
            total_value: round(values.reduce((s, v) => s + v, 0)),
            average_value: round(mean(values)),
            median_value: round(median(values)),
            distinct_authorities: new Set(rows.map((r) => r.authority_id).filter(Boolean)).size,
            distinct_suppliers: new Set(rows.flatMap((r) => r.supplier_ids)).size,
            active_opportunities: active,
            active_estimated_value: round(activeValue._sum.estimated_value ?? 0),
            upcoming_opportunities: upcoming,
            open_consultations: consultations,
            sampled: values.length >= SAMPLE,
        };
    }

    async byCpv(orgId: string, q: AnalyticsQueryType) {
        const rows = await this.rows(orgId, q);
        const groups = new Map<string, number[]>();
        rows.forEach((r) => {
            const main = r.cpv[0];
            if (!main) return;
            const prefix = main.split('-')[0].slice(0, q.level);
            groups.set(prefix, [...(groups.get(prefix) ?? []), r.value]);
        });
        const top = [...groups.entries()].map(([prefix, values]) => ({ prefix, values })).sort((a, b) => b.values.reduce((s, v) => s + v, 0) - a.values.reduce((s, v) => s + v, 0)).slice(0, q.limit);
        const labels = await this.cpvLabels(top.map((t) => t.prefix));
        return top.map((t) => ({
            cpv_prefix: t.prefix,
            cpv_code: labels.get(t.prefix)?.code ?? null,
            label: labels.get(t.prefix)?.label ?? `CPV ${t.prefix}`,
            competitions: t.values.length,
            total_value: round(t.values.reduce((s, v) => s + v, 0)),
            average_value: round(mean(t.values)),
            median_value: round(median(t.values)),
        }));
    }

    async byAuthority(orgId: string, q: AnalyticsQueryType) {
        const rows = await this.rows(orgId, q);
        const groups = new Map<string, { values: number[]; cpvs: Map<string, number> }>();
        rows.forEach((r) => {
            if (!r.authority_id) return;
            const g = groups.get(r.authority_id) ?? { values: [], cpvs: new Map() };
            g.values.push(r.value);
            const div = r.cpv[0]?.slice(0, 3);
            if (div) g.cpvs.set(div, (g.cpvs.get(div) ?? 0) + 1);
            groups.set(r.authority_id, g);
        });
        const top = [...groups.entries()].sort((a, b) => b[1].values.reduce((s, v) => s + v, 0) - a[1].values.reduce((s, v) => s + v, 0)).slice(0, q.limit);
        const authorities = await this.prisma.authority.findMany({ where: { id: { in: top.map(([id]) => id) } }, select: { id: true, name: true, authority_type: true, region_code: true } });
        const byId = new Map(authorities.map((a) => [a.id, a]));
        const commonPrefixes = top.map(([, g]) => [...g.cpvs.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]).filter(Boolean) as string[];
        const labels = await this.cpvLabels(commonPrefixes);
        return top.map(([id, g]) => {
            const common = [...g.cpvs.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
            return {
                authority: byId.get(id) ?? { id, name: 'Data unavailable', authority_type: null, region_code: null },
                procurements: g.values.length,
                total_spending: round(g.values.reduce((s, v) => s + v, 0)),
                average_procurement: round(mean(g.values)),
                most_common_category: common ? labels.get(common)?.label ?? `CPV ${common}` : null,
            };
        });
    }

    async bySupplier(orgId: string, q: AnalyticsQueryType) {
        const rows = await this.rows(orgId, q);
        const groups = new Map<string, { values: number[]; cpvs: Set<string>; authorities: Set<string> }>();
        rows.forEach((r) =>
            r.supplier_ids.forEach((sid) => {
                const g = groups.get(sid) ?? { values: [], cpvs: new Set(), authorities: new Set() };
                g.values.push(r.value);
                r.cpv.slice(0, 2).forEach((c) => g.cpvs.add(c));
                if (r.authority_id) g.authorities.add(r.authority_id);
                groups.set(sid, g);
            }),
        );
        const top = [...groups.entries()].sort((a, b) => b[1].values.length - a[1].values.length || b[1].values.reduce((s, v) => s + v, 0) - a[1].values.reduce((s, v) => s + v, 0)).slice(0, q.limit);
        const suppliers = await this.prisma.supplier.findMany({ where: { id: { in: top.map(([id]) => id) } }, select: { id: true, name: true } });
        const byId = new Map(suppliers.map((s) => [s.id, s]));
        return top.map(([id, g]) => ({
            supplier: byId.get(id) ?? { id, name: 'Data unavailable' },
            contracts_won: g.values.length,
            total_contract_value: round(g.values.reduce((s, v) => s + v, 0)),
            average_contract: round(mean(g.values)),
            categories: [...g.cpvs].slice(0, 5),
            authorities_count: g.authorities.size,
        }));
    }

    async trends(orgId: string, q: AnalyticsQueryType & { granularity?: 'month' | 'year' }) {
        const rows = await this.rows(orgId, q);
        const length = q.months === 0 || q.months > 36 ? 4 : 7;
        const groups = new Map<string, number[]>();
        rows.forEach((r) => {
            if (!r.date) return;
            const period = new Date(r.date).toISOString().slice(0, length);
            groups.set(period, [...(groups.get(period) ?? []), r.value]);
        });
        return [...groups.entries()]
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([period, values]) => ({ period, competitions: values.length, total_value: round(values.reduce((s, v) => s + v, 0)), average_value: round(mean(values)) }));
    }

    private async cpvLabels(prefixes: string[]): Promise<Map<string, { code: string; label: string }>> {
        const map = new Map<string, { code: string; label: string }>();
        if (!prefixes.length) return map;
        const digits = prefixes.map((p) => p.padEnd(8, '0'));
        const rows = await this.prisma.cpv.findMany({ where: { digits: { in: digits } }, select: { code: true, digits: true, description_en: true, description_el: true } });
        rows.forEach((r) => {
            const prefix = prefixes.find((p) => p.padEnd(8, '0') === r.digits);
            if (prefix) map.set(prefix, { code: r.code, label: r.description_en ?? r.description_el });
        });
        return map;
    }
}
