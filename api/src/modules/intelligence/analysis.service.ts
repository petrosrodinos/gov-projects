import { Injectable, NotFoundException } from '@nestjs/common';
import { AnalysisKind, Language, Prisma } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { ProcurementAiService, AiCallContext } from '@/modules/ai/procurement-ai.service';
import { PromptVersions } from '@/modules/ai/prompts/prompts';
import { formatOpportunity } from '@/modules/ai/utils/ai-context.utils';
import { DocumentsService } from '@/modules/documents/documents.service';
import type { Requirements } from '@/modules/ai/schemas/ai-output.schemas';

const OPPORTUNITY_CONTEXT_INCLUDE = { authority: { select: { name: true, authority_type: true } } } satisfies Prisma.OpportunityInclude;

/**
 * Opportunity-level AI analyses (summary, requirements). These analyse public data
 * only, so they are shared across organizations and versioned by the opportunity's
 * content hash + prompt version: unchanged source data is never re-analysed.
 */
@Injectable()
export class AnalysisService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly ai: ProcurementAiService,
        private readonly documents: DocumentsService,
    ) {}

    /** One stored analysis per language: `requestedLanguage` (else the user's preference) picks which one is read or generated. */
    async getOrGenerate(opportunityId: string, kind: AnalysisKind, ctx: AiCallContext, force = false, requestedLanguage?: Language) {
        const language = await this.ai.resolveLanguage(ctx.userId, requestedLanguage);
        const opp = await this.prisma.opportunity.findUnique({ where: { id: opportunityId }, include: OPPORTUNITY_CONTEXT_INCLUDE });
        if (!opp) throw new NotFoundException('Opportunity not found');
        const promptVersion = kind === AnalysisKind.SUMMARY ? PromptVersions.SUMMARY : PromptVersions.REQUIREMENTS;

        if (!force) {
            const existing = await this.prisma.opportunityAnalysis.findUnique({
                where: { opportunity_id_kind_language_source_data_version_prompt_version: { opportunity_id: opportunityId, kind, language, source_data_version: opp.content_hash, prompt_version: promptVersion } },
            });
            if (existing) return { ...existing, is_stale: false };
        }

        await this.documents.ensureExtracted(opportunityId, kind === AnalysisKind.REQUIREMENTS ? 3 : 1);
        const chunks = await this.documents.retrieve({ opportunityId }, kind === AnalysisKind.REQUIREMENTS ? 'απαιτήσεις δικαιολογητικά κριτήρια ανάθεσης πιστοποίηση εμπειρία προσωπικό εγγύηση requirements criteria certification experience' : undefined, kind === AnalysisKind.REQUIREMENTS ? 16_000 : 6_000);
        const cpvLabels = await this.cpvLabels(opp.cpv_codes);
        const prompt = [
            formatOpportunity(opp, cpvLabels),
            chunks.length ? `## Document excerpts (pages marked [p.N])\n${this.documents.formatChunks(chunks)}` : '## Document excerpts\nData unavailable — no document text could be extracted. Base the analysis on metadata only and state this.',
        ].join('\n\n');

        const taskCtx = { ...ctx, language };
        const result = kind === AnalysisKind.SUMMARY ? await this.ai.summarizeOpportunity(prompt, taskCtx) : await this.ai.analyzeRequirements(prompt, taskCtx);
        const saved = await this.prisma.opportunityAnalysis.upsert({
            where: { opportunity_id_kind_language_source_data_version_prompt_version: { opportunity_id: opportunityId, kind, language, source_data_version: opp.content_hash, prompt_version: result.promptVersion } },
            create: { opportunity_id: opportunityId, kind, language, content: { ...result.output, documents_used: chunks.length } as unknown as Prisma.InputJsonValue, model: result.model, prompt_version: result.promptVersion, source_data_version: opp.content_hash, generated_at: result.generatedAt },
            update: { content: { ...result.output, documents_used: chunks.length } as unknown as Prisma.InputJsonValue, model: result.model, generated_at: result.generatedAt },
        });
        return { ...saved, is_stale: false };
    }

    async latestRequirements(opportunityId: string): Promise<Requirements | null> {
        const analysis = await this.prisma.opportunityAnalysis.findFirst({ where: { opportunity_id: opportunityId, kind: AnalysisKind.REQUIREMENTS }, orderBy: { generated_at: 'desc' } });
        return (analysis?.content as unknown as Requirements) ?? null;
    }

    /** ESPD guidance: indicator from procedure data + document checklist from requirements (if analysed). */
    async espd(opportunityId: string) {
        const opp = await this.prisma.opportunity.findUnique({ where: { id: opportunityId }, select: { requires_espd: true, procedure_type: true, legal_context: true } });
        if (!opp) throw new NotFoundException('Opportunity not found');
        const requirements = await this.latestRequirements(opportunityId);
        return {
            indicator: opp.requires_espd,
            indicator_basis: `Procedure ${opp.procedure_type}${opp.legal_context ? ` under ${opp.legal_context}` : ''} (indicative)`,
            ai_assessment: requirements?.espd_required ?? null,
            checklist: requirements?.submission_documents ?? [],
            official_service_url: 'https://espd.eprocurement.gov.gr/',
            disclaimer: 'Indicative guidance only. The platform does not submit ESPD documents; use the official ESPD service and verify the tender documents.',
        };
    }

    async cpvLabels(codes: string[]): Promise<Record<string, string>> {
        if (!codes.length) return {};
        const rows = await this.prisma.cpv.findMany({ where: { code: { in: codes } }, select: { code: true, description_en: true, description_el: true } });
        return Object.fromEntries(rows.map((r) => [r.code, r.description_en ?? r.description_el]));
    }
}
