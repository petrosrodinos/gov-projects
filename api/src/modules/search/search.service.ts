import { Injectable } from '@nestjs/common';
import { Language, ProcurementStatus } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { NUTS_REGIONS } from '@/shared/config/geography/nuts-regions';
import { normalizeText } from '@/shared/utils/text/text.utils';
import { parseQuery } from '@/shared/pipes/zod.validation.pipe';
import { ProcurementAiService } from '@/modules/ai/procurement-ai.service';
import type { SearchInterpretation } from '@/modules/ai/schemas/ai-output.schemas';
import { OpportunitiesService } from '@/modules/opportunities/opportunities.service';
import { OpportunityQuerySchema } from '@/modules/opportunities/dto/opportunity-query.schema';
import { ConsultationsService } from '@/modules/market/services/consultations.service';
import { HistoricalService } from '@/modules/market/services/historical.service';
import { CompetitorsService } from '@/modules/market/services/competitors.service';
import { AnalyticsService } from '@/modules/market/services/analytics.service';
import { AnalyticsQuerySchema, CompetitorQuerySchema, ConsultationQuerySchema, HistoricalQuerySchema, HistoricalStatsQuerySchema } from '@/modules/market/dto/market-query.schema';

const DAY_MS = 86_400_000;
const PER_TYPE = 5;

export interface StructuredSearch {
    scope: SearchInterpretation['scope'];
    intent: SearchInterpretation['intent'];
    params: Record<string, string>;
    explanation: string;
}

/**
 * Global search (spec §31) across all entity types and AI natural-language search
 * (spec §24). AI output is never executed directly: it is mapped to validated query
 * parameters of the existing list endpoints (safe query construction).
 */
@Injectable()
export class SearchService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly ai: ProcurementAiService,
        private readonly opportunities: OpportunitiesService,
        private readonly consultations: ConsultationsService,
        private readonly historical: HistoricalService,
        private readonly competitors: CompetitorsService,
        private readonly analytics: AnalyticsService,
    ) {}

    async global(orgId: string, userId: string, q: string) {
        const term = q.trim();
        if (term.length < 2) return { query: term, results: {} };
        const n = normalizeText(term);
        const isCode = /^\d{2,8}(-\d)?$/.test(term);

        const [opportunities, consultations, contracts, awards, authorities, suppliers, cpvs, documents, projects] = await Promise.all([
            this.prisma.opportunity.findMany({ where: { OR: [{ normalized_title: { contains: n } }, { reference_number: term }, { procedure_number: term }] }, select: { id: true, title: true, status: true, submission_deadline: true, estimated_value: true }, orderBy: { published_at: 'desc' }, take: PER_TYPE }),
            this.prisma.consultation.findMany({ where: { OR: [{ normalized_title: { contains: n } }, { reference_number: term }] }, select: { id: true, title: true, status: true, comment_deadline: true }, orderBy: { published_at: 'desc' }, take: PER_TYPE }),
            this.prisma.contract.findMany({ where: { OR: [{ normalized_title: { contains: n } }, { reference_number: term }] }, select: { id: true, title: true, contract_value: true, signed_date: true }, orderBy: { signed_date: 'desc' }, take: PER_TYPE }),
            this.prisma.award.findMany({ where: { OR: [{ normalized_title: { contains: n } }, { reference_number: term }] }, select: { id: true, title: true, award_value: true, award_date: true }, orderBy: { award_date: 'desc' }, take: PER_TYPE }),
            this.prisma.authority.findMany({ where: { normalized_name: { contains: n } }, select: { id: true, name: true, authority_type: true }, take: PER_TYPE }),
            this.prisma.supplier.findMany({ where: { normalized_name: { contains: n } }, select: { id: true, name: true }, take: PER_TYPE }),
            this.prisma.cpv.findMany({ where: isCode ? { digits: { startsWith: term.split('-')[0] } } : { OR: [{ description_el: { contains: term, mode: 'insensitive' } }, { description_en: { contains: term, mode: 'insensitive' } }] }, select: { code: true, description_el: true, description_en: true }, take: PER_TYPE }),
            this.prisma.procurementDocument.findMany({ where: { name: { contains: term, mode: 'insensitive' } }, select: { id: true, name: true, opportunity_id: true, consultation_id: true }, take: PER_TYPE }),
            this.prisma.project.findMany({ where: { organization_id: orgId, name: { contains: term, mode: 'insensitive' } }, select: { id: true, name: true, status: true }, take: PER_TYPE }),
        ]);

        this.log(orgId, userId, 'global', term, null, opportunities.length + consultations.length + contracts.length + awards.length);
        return { query: term, results: { opportunities, consultations, contracts, awards, authorities, suppliers, cpvs, documents, projects } };
    }

    /** Natural language → structured, validated search parameters. */
    async interpret(orgId: string, userId: string, query: string, extra: { useProfile?: boolean; language?: Language } = {}): Promise<StructuredSearch & { model: string }> {
        const language = await this.ai.resolveLanguage(userId, extra.language);
        const org = await this.prisma.organization.findUnique({ where: { id: orgId }, select: { name: true, services: true, keywords: true, cpv_codes: true, geographic_coverage: true } });
        const regions = NUTS_REGIONS.GR.map((r) => `${r.code}=${r.name_en}/${r.name_local}`).join(', ');
        const prompt = [`User question: ${query}`, `Today: ${new Date().toISOString().slice(0, 10)}`, `Region codes: ${regions}`, `Company keywords: ${[...(org?.services ?? []), ...(org?.keywords ?? [])].slice(0, 15).join(', ') || 'n/a'}`].join('\n');
        const result = await this.ai.interpretSearch(prompt, { organizationId: orgId, userId, language });
        const i = result.output;
        const params: Record<string, string> = {};
        const validCpvs = await this.validCpvPrefixes(i.cpv_prefixes);
        const regionCodes = i.regions.filter((r) => NUTS_REGIONS.GR.some((x) => x.code === r));
        const useProfile = i.use_organization_profile || extra.useProfile;

        if (i.keywords.length && !validCpvs.length) params.q = i.keywords[0];
        if (validCpvs.length) params.cpv = validCpvs.join(',');
        else if (useProfile && org?.cpv_codes.length) params.cpv = org.cpv_codes.map((c) => c.split('-')[0].replace(/0+$/, '')).join(',');
        if (regionCodes.length) params.region = regionCodes.join(',');

        if (i.scope === 'opportunities') {
            if (i.min_budget !== null) params.min_budget = String(i.min_budget);
            if (i.max_budget !== null) params.max_budget = String(i.max_budget);
            const statuses = i.statuses.filter((s) => s !== 'HISTORICAL');
            if (statuses.length) params.status = statuses.join(',');
            else params.status = `${ProcurementStatus.ACTIVE},${ProcurementStatus.UPCOMING}`;
            if (i.deadline_within_days) {
                params.deadline_from = new Date().toISOString();
                params.deadline_to = new Date(Date.now() + i.deadline_within_days * DAY_MS).toISOString();
            }
            if (i.within_last_days) params.published_from = new Date(Date.now() - i.within_last_days * DAY_MS).toISOString();
            if (i.keywords.length > 1 && !validCpvs.length) params.filter = JSON.stringify({ op: 'AND', conditions: [{ field: 'keyword', operator: 'contains_any', value: i.keywords }] });
            if (i.keywords.length > 1) delete params.q;
            if (useProfile) params.order_by = 'score';
        } else {
            if (i.min_budget !== null) params.min_value = String(i.min_budget);
            if (i.max_budget !== null) params.max_value = String(i.max_budget);
            if (i.within_last_days) params.date_from = new Date(Date.now() - i.within_last_days * DAY_MS).toISOString();
            if (i.scope === 'historical' && i.within_last_days) params.months = String(Math.max(1, Math.round(i.within_last_days / 30)));
            if (i.scope === 'consultations') delete params.region;
            if (i.keywords.length && !params.q && !validCpvs.length) params.q = i.keywords[0];
        }

        return { scope: i.scope, intent: i.intent, params, explanation: i.explanation, model: result.model };
    }

    async aiSearch(orgId: string, userId: string, query: string, page = 1, language?: Language) {
        const s = await this.interpret(orgId, userId, query, { language });
        const results = await this.execute(orgId, userId, s, page);
        this.log(orgId, userId, 'ai', query, s, (results as any)?.pagination?.total ?? 0);
        return { interpretation: s.explanation, structured_query: { scope: s.scope, intent: s.intent, params: s.params }, model: s.model, generated_by_ai: true, results };
    }

    async execute(orgId: string, userId: string, s: StructuredSearch, page = 1, limit = 20) {
        const p: Record<string, string> = { ...s.params, page: String(page), limit: String(limit) };
        const pipe = parseQuery;
        if (s.intent === 'top_suppliers') return { kind: 'competitors', data: await this.competitors.topSuppliers(orgId, pipe(CompetitorQuerySchema, { cpv: p.cpv ?? '', region: p.region ?? '', months: p.months ?? '24' })) };
        if (s.intent === 'top_authorities') return { kind: 'authorities', data: await this.analytics.byAuthority(orgId, pipe(AnalyticsQuerySchema, { cpv: p.cpv ?? '', region: p.region ?? '', months: p.months ?? '24' })) };
        if (s.intent === 'statistics' || (s.scope === 'historical' && s.intent !== 'list')) {
            const statsParams = Object.fromEntries(Object.entries(p).filter(([k]) => k !== 'months'));
            return { kind: 'statistics', data: await this.historical.stats(orgId, pipe(HistoricalStatsQuerySchema, statsParams)) };
        }
        if (s.scope === 'consultations') return { kind: 'consultations', ...(await this.consultations.findAll(orgId, pipe(ConsultationQuerySchema, p))) };
        if (s.scope === 'historical') return { kind: 'contracts', ...(await this.historical.contracts(orgId, pipe(HistoricalQuerySchema, Object.fromEntries(Object.entries(p).filter(([k]) => k !== 'months'))))) };
        return { kind: 'opportunities', ...(await this.opportunities.findAll(orgId, userId, pipe(OpportunityQuerySchema, p))) };
    }

    private async validCpvPrefixes(prefixes: string[]): Promise<string[]> {
        const cleaned = prefixes.map((p) => p.replace(/[^\d]/g, '').slice(0, 8)).filter((p) => p.length >= 2);
        if (!cleaned.length) return [];
        const valid: string[] = [];
        for (const p of cleaned) {
            const exists = await this.prisma.cpv.findFirst({ where: { digits: { startsWith: p } }, select: { code: true } });
            if (exists) valid.push(p);
        }
        return valid;
    }

    private log(orgId: string, userId: string, kind: string, query: string, structured: unknown, count: number) {
        setImmediate(async () => {
            try {
                await this.prisma.searchLog.create({ data: { organization_id: orgId, user_id: userId, kind, query: query.slice(0, 500), structured: structured as any, result_count: count } });
            } catch {
                /* non-critical */
            }
        });
    }
}
