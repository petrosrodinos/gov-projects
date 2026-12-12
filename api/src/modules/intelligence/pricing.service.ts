import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Language, OrgRole, Prisma } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { OrgContext, hasOrgRole } from '@/shared/interfaces/org-context.interface';
import { clamp, percentile, round } from '@/shared/utils/text/stats.utils';
import { ProcurementAiService } from '@/modules/ai/procurement-ai.service';
import { formatOpportunity } from '@/modules/ai/utils/ai-context.utils';
import { AuditActions, AuditService } from '@/modules/audit/audit.service';
import { ComparablesService, ComparableStats } from './comparables.service';

const MIN_COMPARABLES = 3;

export interface PriceComputation {
    recommended: number | null;
    low: number | null;
    high: number | null;
    confidence: number | null;
    method: 'budget_ratio' | 'comparable_median' | 'insufficient_data';
    ratioP25: number | null;
    ratioP75: number | null;
}

/**
 * Price intelligence (spec §26, §55): statistics over comparable historical contracts
 * produce the recommendation deterministically; AI only explains it and may nudge it
 * within ±10%. Never presented as a prediction of the winning price.
 */
@Injectable()
export class PricingService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly comparables: ComparablesService,
        private readonly ai: ProcurementAiService,
        private readonly audit: AuditService,
    ) {}

    compute(budget: number | null, stats: ComparableStats, records: { value: number; budget: number | null; similarity: number }[], cpvLevel: string): PriceComputation {
        if (stats.count < MIN_COMPARABLES) return { recommended: null, low: null, high: null, confidence: null, method: 'insufficient_data', ratioP25: null, ratioP75: null };

        const ratios = records.filter((r) => r.budget && r.budget > 0).map((r) => r.value / r.budget!).filter((r) => r > 0.2 && r <= 1.5);
        let recommended: number;
        let low: number;
        let high: number;
        let method: PriceComputation['method'];
        const ratioP25 = round(percentile(ratios, 25), 3);
        const ratioP75 = round(percentile(ratios, 75), 3);

        if (budget && ratios.length >= MIN_COMPARABLES && stats.award_to_budget_ratio) {
            const ratio = clamp(stats.award_to_budget_ratio, 0.6, 1);
            recommended = budget * ratio;
            low = budget * clamp(ratioP25 ?? ratio * 0.95, 0.5, 1);
            high = budget * clamp(ratioP75 ?? ratio * 1.03, 0.5, 1);
            method = 'budget_ratio';
        } else {
            recommended = stats.median!;
            low = stats.p25!;
            high = stats.p75!;
            method = 'comparable_median';
        }

        // Offers above the estimated budget are normally rejected — never recommend above it.
        if (budget) {
            recommended = Math.min(recommended, budget);
            high = Math.min(high, budget);
            low = Math.min(low, recommended);
        }

        const avgSimilarity = records.slice(0, 10).reduce((s, r) => s + r.similarity, 0) / Math.min(10, records.length);
        const iqrSpread = stats.median ? ((stats.p75 ?? 0) - (stats.p25 ?? 0)) / stats.median : 1;
        let confidence = 20;
        confidence += stats.count >= 15 ? 30 : stats.count >= 8 ? 22 : stats.count >= 5 ? 14 : 6;
        confidence += cpvLevel === 'exact' ? 15 : cpvLevel === 'group' ? 8 : 0;
        confidence += iqrSpread < 0.4 ? 15 : iqrSpread < 0.8 ? 8 : 0;
        confidence += Math.round(avgSimilarity * 15);
        confidence += method === 'budget_ratio' ? 5 : 0;

        return { recommended: round(recommended, 0), low: round(low, 0), high: round(high, 0), confidence: clamp(Math.round(confidence), 10, 90), method, ratioP25, ratioP75 };
    }

    async create(org: OrgContext, userId: string, opportunityId: string, requestedLanguage?: Language) {
        const language = await this.ai.resolveLanguage(userId, requestedLanguage);
        if (!hasOrgRole(org.role, OrgRole.MEMBER)) throw new ForbiddenException('Viewers cannot run price analysis');
        const opp = await this.prisma.opportunity.findUnique({ where: { id: opportunityId }, include: { authority: { select: { name: true, authority_type: true } } } });
        if (!opp) throw new NotFoundException('Opportunity not found');

        const { records, criteria, stats } = await this.comparables.find({ ...opp, authority_type: opp.authority?.authority_type }, { months: 36, limit: 40 });
        const computed = this.compute(opp.estimated_value, stats, records, criteria.cpv_level);

        let reasoning = this.deterministicReasoning(opp.estimated_value, stats, computed, criteria.cpv_level, criteria.months, language);
        let model: string | null = null;
        let recommended = computed.recommended;
        let generatedByAi = false;

        if (computed.recommended && this.ai.isConfigured) {
            try {
                const prompt = [
                    formatOpportunity(opp),
                    `## Statistics over ${stats.count} comparable contracts (last ${criteria.months} months, CPV level: ${criteria.cpv_level})`,
                    JSON.stringify({ ...stats, method: computed.method, recommended: computed.recommended, range: [computed.low, computed.high], confidence: computed.confidence }),
                    `## Top comparables`,
                    records.slice(0, 12).map((r, i) => `${i + 1}. ${r.title} — €${Math.round(r.value)}${r.budget ? ` (budget €${Math.round(r.budget)})` : ''} · ${r.authority_name ?? 'n/a'} · ${r.date ? new Date(r.date).toISOString().slice(0, 10) : 'n/a'} · ${r.reasons.join(', ')}`).join('\n'),
                ].join('\n\n');
                const result = await this.ai.recommendPrice(prompt, { organizationId: org.id, userId, language });
                recommended = round(computed.recommended * result.output.adjustment_factor, 0);
                if (opp.estimated_value) recommended = Math.min(recommended!, opp.estimated_value);
                reasoning = `${result.output.reasoning}${result.output.caveats.length ? `\n\n${language === Language.el ? 'Επιφυλάξεις' : 'Caveats'}:\n- ${result.output.caveats.join('\n- ')}` : ''}`;
                model = result.model;
                generatedByAi = true;
            } catch {
                /* deterministic reasoning remains available */
            }
        }

        const analysis = await this.prisma.priceAnalysis.create({
            data: {
                organization_id: org.id,
                opportunity_id: opportunityId,
                created_by_id: userId,
                estimated_budget: opp.estimated_value,
                comparable_count: stats.count,
                comparables: records.map((r) => ({ id: r.id, type: r.type, reference_number: r.reference_number, title: r.title, value: r.value, budget: r.budget, date: r.date, authority: r.authority_name, suppliers: r.suppliers.map((s) => s.name), similarity: r.similarity, reasons: r.reasons, official_url: r.official_url })) as unknown as Prisma.InputJsonValue,
                criteria: { ...criteria, method: computed.method, ratio_p25: computed.ratioP25, ratio_p75: computed.ratioP75 } as unknown as Prisma.InputJsonValue,
                average: stats.average,
                median: stats.median,
                p25: stats.p25,
                p75: stats.p75,
                minimum: stats.minimum,
                maximum: stats.maximum,
                award_to_budget_ratio: stats.award_to_budget_ratio,
                recommended_price: recommended,
                range_low: computed.low,
                range_high: computed.high,
                confidence: computed.confidence,
                reasoning,
                language,
                generated_by_ai: generatedByAi,
                model,
                source_data_version: opp.content_hash,
            },
        });
        this.audit.log({ action: AuditActions.PRICE_RECOMMENDATION, organizationId: org.id, userId, entityType: 'opportunity', entityId: opportunityId, metadata: { analysis_id: analysis.id, recommended, comparables: stats.count } });
        return analysis;
    }

    list(orgId: string, opportunityId: string) {
        return this.prisma.priceAnalysis.findMany({ where: { organization_id: orgId, opportunity_id: opportunityId }, orderBy: { generated_at: 'desc' }, take: 20 });
    }

    async override(org: OrgContext, userId: string, analysisId: string, price: number | null, reason?: string) {
        if (!hasOrgRole(org.role, OrgRole.MEMBER)) throw new ForbiddenException('Viewers cannot override prices');
        if (price !== null && (!Number.isFinite(price) || price <= 0)) throw new BadRequestException('Price must be positive');
        const analysis = await this.prisma.priceAnalysis.findFirst({ where: { id: analysisId, organization_id: org.id } });
        if (!analysis) throw new NotFoundException('Price analysis not found');
        const updated = await this.prisma.priceAnalysis.update({
            where: { id: analysisId },
            data: { override_price: price, override_reason: reason ?? null, overridden_by_id: price === null ? null : userId, overridden_at: price === null ? null : new Date() },
        });
        this.audit.log({ action: AuditActions.PRICE_OVERRIDDEN, organizationId: org.id, userId, entityType: 'opportunity', entityId: analysis.opportunity_id, metadata: { analysis_id: analysisId, price, reason } });
        return updated;
    }

    private deterministicReasoning(budget: number | null, stats: ComparableStats, c: PriceComputation, level: string, months: number, language: Language): string {
        const el = language === Language.el;
        if (c.method === 'insufficient_data') {
            return el
                ? `Δεν υπάρχουν επαρκή δεδομένα: βρέθηκαν μόνο ${stats.count} συγκρίσιμες συμβάσεις τους τελευταίους ${months} μήνες (ελάχιστο ${MIN_COMPARABLES}). Δεν παράγεται σύσταση τιμής χωρίς επαρκή ιστορικά στοιχεία.`
                : `Data unavailable: only ${stats.count} comparable contract(s) found in the last ${months} months (minimum ${MIN_COMPARABLES}). No price recommendation is produced without sufficient historical evidence.`;
        }
        const eur = (v: number | null) => (v === null ? 'n/a' : `€${Math.round(v).toLocaleString('el-GR')}`);
        const levelText = el ? (level === 'exact' ? 'ίδιος CPV' : level === 'group' ? 'ίδια ομάδα CPV' : 'ίδιο τμήμα CPV') : level === 'exact' ? 'same CPV' : level === 'group' ? 'same CPV group' : 'same CPV division';
        const lines = el
            ? [`Βάσει ${stats.count} συγκρίσιμων συμβάσεων (${levelText}, τελευταίοι ${months} μήνες).`, `Αξίες συγκρίσιμων: διάμεσος ${eur(stats.median)}, ενδοτεταρτημοριακό εύρος ${eur(stats.p25)}–${eur(stats.p75)}.`]
            : [`Based on ${stats.count} comparable contracts (${levelText}, last ${months} months).`, `Comparable values: median ${eur(stats.median)}, interquartile range ${eur(stats.p25)}–${eur(stats.p75)}.`];
        if (c.method === 'budget_ratio' && budget) {
            const ratio = Math.round((stats.award_to_budget_ratio ?? 1) * 100);
            const below = stats.below_budget_share !== null ? Math.round(stats.below_budget_share * 100) : null;
            lines.push(
                el
                    ? `Οι συγκρίσιμες κατακυρώσεις ήταν συνήθως στο ${ratio}% του προϋπολογισμού τους${below !== null ? ` (το ${below}% κάτω από τον προϋπολογισμό)` : ''}· εφαρμόστηκε στον προϋπολογισμό ${eur(budget)}.`
                    : `Comparable awards were typically ${ratio}% of their estimated budget${below !== null ? ` (${below}% came in below budget)` : ''}; applied to this budget of ${eur(budget)}.`,
            );
        }
        if (budget) lines.push(el ? 'Η σύσταση περιορίζεται στον εκτιμώμενο προϋπολογισμό, καθώς προσφορές πάνω από αυτόν συνήθως απορρίπτονται.' : 'The recommendation is capped at the estimated budget because offers above it are normally rejected.');
        lines.push(el ? 'Πρόκειται για στατιστική καθοδήγηση, όχι πρόβλεψη της τιμής που θα κερδίσει.' : 'This is statistical guidance, not a prediction of the winning price.');
        return lines.join(' ');
    }
}
