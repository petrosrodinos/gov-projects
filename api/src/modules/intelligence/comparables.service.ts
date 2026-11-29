import { Injectable } from '@nestjs/common';
import { Prisma, ProcedureType } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { normalizeText, tokenSimilarity } from '@/shared/utils/text/text.utils';
import { mean, median, percentile, round } from '@/shared/utils/text/stats.utils';

export interface ComparableRecord {
    id: string;
    type: 'contract' | 'award';
    reference_number: string;
    title: string;
    value: number;
    budget: number | null;
    date: Date | null;
    authority_id: string | null;
    authority_name: string | null;
    authority_type: string | null;
    procedure_type: ProcedureType;
    cpv_codes: string[];
    suppliers: { id: string; name: string }[];
    similarity: number;
    reasons: string[];
    official_url: string | null;
}

export interface ComparableStats {
    count: number;
    average: number | null;
    median: number | null;
    p25: number | null;
    p75: number | null;
    minimum: number | null;
    maximum: number | null;
    award_to_budget_ratio: number | null;
    below_budget_share: number | null;
}

export interface ComparableSubject {
    id?: string;
    title: string;
    cpv_codes: string[];
    authority_id?: string | null;
    authority_type?: string | null;
    estimated_value?: number | null;
    procedure_type?: ProcedureType;
}

export interface ComparableCriteria {
    months: number;
    cpv_level: 'exact' | 'group' | 'division';
    same_authority_type: boolean;
    value_band: [number, number] | null;
    sources: string[];
}

const DAY_MS = 86_400_000;

/**
 * Finds historical contracts/awards comparable to a procurement (same CPV family,
 * recent, similar scale) and computes price statistics. Every comparable carries the
 * reasons it was selected so recommendations remain explainable (spec §26, §56).
 */
@Injectable()
export class ComparablesService {
    constructor(private readonly prisma: PrismaService) {}

    async find(subject: ComparableSubject, options: { months?: number; limit?: number } = {}): Promise<{ records: ComparableRecord[]; criteria: ComparableCriteria; stats: ComparableStats }> {
        const months = options.months ?? 36;
        const limit = options.limit ?? 40;
        // months = 0 means all time (no lower date bound).
        const since = months > 0 ? new Date(Date.now() - months * 30 * DAY_MS) : null;
        const digits = subject.cpv_codes.map((c) => c.split('-')[0]).filter(Boolean);
        if (!digits.length) {
            return { records: [], criteria: { months, cpv_level: 'exact', same_authority_type: false, value_band: null, sources: [] }, stats: this.stats([]) };
        }

        // Progressive widening: exact CPV → 5-digit group → 2-digit division.
        const levels: { level: ComparableCriteria['cpv_level']; codes: string[] }[] = [
            { level: 'exact', codes: subject.cpv_codes },
            { level: 'group', codes: this.expandPrefix(digits, 5) },
            { level: 'division', codes: this.expandPrefix(digits, 2) },
        ];
        const valueBand: [number, number] | null = subject.estimated_value ? [subject.estimated_value * 0.2, subject.estimated_value * 5] : null;

        let chosen: ComparableCriteria['cpv_level'] = 'exact';
        let rows: ComparableRecord[] = [];
        for (const { level, codes } of levels) {
            if (!codes.length && level !== 'exact') continue;
            rows = await this.query(subject, level, codes, since, valueBand);
            chosen = level;
            if (rows.length >= 5) break;
        }

        const title = normalizeText(subject.title);
        const scored = rows
            .map((r) => {
                const sim = tokenSimilarity(title, r.title);
                const reasons = [chosen === 'exact' ? 'Same CPV' : chosen === 'group' ? 'Same CPV group' : 'Same CPV division', months > 0 ? `Last ${months} months` : 'All time'];
                let similarity = 0.4 + (chosen === 'exact' ? 0.3 : chosen === 'group' ? 0.2 : 0.05) + sim * 0.3;
                if (subject.authority_id && r.authority_id === subject.authority_id) {
                    similarity += 0.1;
                    reasons.push('Same authority');
                } else if (subject.authority_type && r.authority_type === subject.authority_type) {
                    similarity += 0.05;
                    reasons.push('Same authority type');
                }
                if (subject.estimated_value && r.value >= subject.estimated_value * 0.5 && r.value <= subject.estimated_value * 2) {
                    similarity += 0.05;
                    reasons.push('Similar budget');
                }
                if (sim >= 0.25) reasons.push('Similar scope (title)');
                return { ...r, similarity: Math.min(1, round(similarity, 3)!), reasons };
            })
            .sort((a, b) => b.similarity - a.similarity)
            .slice(0, limit);

        return {
            records: scored,
            criteria: { months, cpv_level: chosen, same_authority_type: false, value_band: valueBand, sources: ['KIMDIS contracts', 'KIMDIS awards'] },
            stats: this.stats(scored),
        };
    }

    stats(records: { value: number; budget: number | null }[]): ComparableStats {
        const values = records.map((r) => r.value).filter((v) => v > 0);
        const ratios = records.filter((r) => r.budget && r.budget > 0 && r.value > 0).map((r) => r.value / r.budget!);
        return {
            count: values.length,
            average: round(mean(values)),
            median: round(median(values)),
            p25: round(percentile(values, 25)),
            p75: round(percentile(values, 75)),
            minimum: values.length ? Math.min(...values) : null,
            maximum: values.length ? Math.max(...values) : null,
            award_to_budget_ratio: round(median(ratios), 3),
            below_budget_share: ratios.length ? round(ratios.filter((r) => r < 1).length / ratios.length, 3) : null,
        };
    }

    private expandPrefix(digits: string[], length: number): string[] {
        return Array.from(new Set(digits.map((d) => d.slice(0, length))));
    }

    private async query(subject: ComparableSubject, level: ComparableCriteria['cpv_level'], codes: string[], since: Date | null, valueBand: [number, number] | null): Promise<ComparableRecord[]> {
        if (!codes.length) return [];
        // Exact level uses the GIN-indexed array overlap. Prefix levels cannot use the array
        // index, so they scan a date/value-bounded recent window and match prefixes in-app.
        const contractWhere: Prisma.ContractWhereInput = {
            cancelled: false,
            ...(since && { signed_date: { gte: since } }),
            contract_value: valueBand ? { gte: valueBand[0], lte: valueBand[1] } : { gt: 0 },
            ...(subject.id && { opportunity_id: { not: subject.id } }),
            ...(level === 'exact' && { cpv_codes: { hasSome: codes } }),
        };
        const awardWhere: Prisma.AwardWhereInput = {
            cancelled: false,
            ...(since && { award_date: { gte: since } }),
            award_value: valueBand ? { gte: valueBand[0], lte: valueBand[1] } : { gt: 0 },
            ...(subject.id && { opportunity_id: { not: subject.id } }),
            ...(level === 'exact' && { cpv_codes: { hasSome: codes } }),
        };

        const take = level === 'exact' ? 300 : 1500;
        const [contracts, awards] = await Promise.all([
            this.prisma.contract.findMany({
                where: contractWhere,
                orderBy: { signed_date: 'desc' },
                take,
                select: { id: true, reference_number: true, title: true, contract_value: true, estimated_value: true, signed_date: true, authority_id: true, procedure_type: true, cpv_codes: true, official_url: true, authority: { select: { name: true, authority_type: true } }, suppliers: { select: { supplier: { select: { id: true, name: true } } } } },
            }),
            this.prisma.award.findMany({
                where: awardWhere,
                orderBy: { award_date: 'desc' },
                take,
                select: { id: true, reference_number: true, title: true, award_value: true, budget: true, award_date: true, authority_id: true, procedure_type: true, cpv_codes: true, official_url: true, authority: { select: { name: true, authority_type: true } }, suppliers: { select: { supplier: { select: { id: true, name: true } } } } },
            }),
        ]);

        const prefixLen = level === 'group' ? 5 : 2;
        const matchesPrefix = (cpvs: string[]) => level === 'exact' || cpvs.some((c) => codes.includes(c.split('-')[0].slice(0, prefixLen)));

        const mapped: ComparableRecord[] = [
            ...contracts
                .filter((c) => matchesPrefix(c.cpv_codes))
                .map((c) => ({
                    id: c.id,
                    type: 'contract' as const,
                    reference_number: c.reference_number,
                    title: c.title,
                    value: c.contract_value ?? 0,
                    budget: c.estimated_value,
                    date: c.signed_date,
                    authority_id: c.authority_id,
                    authority_name: c.authority?.name ?? null,
                    authority_type: c.authority?.authority_type ?? null,
                    procedure_type: c.procedure_type,
                    cpv_codes: c.cpv_codes,
                    suppliers: c.suppliers.map((s) => s.supplier),
                    similarity: 0,
                    reasons: [],
                    official_url: c.official_url,
                })),
            ...awards
                .filter((a) => matchesPrefix(a.cpv_codes))
                .map((a) => ({
                    id: a.id,
                    type: 'award' as const,
                    reference_number: a.reference_number,
                    title: a.title,
                    value: a.award_value ?? 0,
                    budget: a.budget,
                    date: a.award_date,
                    authority_id: a.authority_id,
                    authority_name: a.authority?.name ?? null,
                    authority_type: a.authority?.authority_type ?? null,
                    procedure_type: a.procedure_type,
                    cpv_codes: a.cpv_codes,
                    suppliers: a.suppliers.map((s) => s.supplier),
                    similarity: 0,
                    reasons: [],
                    official_url: a.official_url,
                })),
        ];

        // De-duplicate award/contract pairs describing the same procurement (same authority, value, title).
        const seen = new Set<string>();
        return mapped.filter((r) => {
            const key = `${r.authority_id}:${Math.round(r.value)}:${normalizeText(r.title).slice(0, 40)}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return r.value > 0;
        });
    }
}
