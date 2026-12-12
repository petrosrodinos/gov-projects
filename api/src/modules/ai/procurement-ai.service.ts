import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { RedisService } from '@/core/databases/redis/redis.service';
import { AiService } from '@/integrations/ai/services/ai.service';
import { sha256, stableStringify } from '@/shared/utils/text/hash.utils';
import { truncate } from '@/shared/utils/text/text.utils';
import { Language } from 'generated/prisma';
import { OutputLanguageInstructions, PromptVersions, SystemPrompts } from './prompts/prompts';
import { AiQuotaService } from './ai-quota.service';
import {
    BidAnalysisOutput,
    BidAnalysisSchema,
    ConsultationCommentSummary,
    ConsultationCommentSummarySchema,
    DocumentAnalysisOutput,
    DocumentAnalysisSchema,
    DocumentAnswer,
    DocumentAnswerSchema,
    GroundedAnswer,
    GroundedAnswerSchema,
    MatchExplanation,
    MatchExplanationSchema,
    OrganizationOffer,
    OrganizationOfferSchema,
    ProjectSuggestion,
    ProjectSuggestionSchema,
    OpportunitySummary,
    OpportunitySummarySchema,
    PriceReasoning,
    PriceReasoningSchema,
    ProposalDraft,
    ProposalDraftSchema,
    ProposalSectionKey,
    ProposalSectionSchema,
    Requirements,
    RequirementsSchema,
    SearchInterpretation,
    SearchInterpretationSchema,
} from './schemas/ai-output.schemas';

export type ModelTier = 'fast' | 'smart';

const BLOCKED_LOG_WINDOW_SECONDS = 600;

export interface AiCallContext {
    organizationId?: string | null;
    userId?: string | null;
}

/** A generation call: accounting context plus the language the output is written in. */
export interface AiTaskContext extends AiCallContext {
    language: Language;
}

export interface AiResult<T> {
    output: T;
    model: string;
    promptVersion: string;
    language: Language;
    cached: boolean;
    generatedAt: Date;
}

interface RunOptions<T extends z.ZodTypeAny> {
    feature: string;
    promptVersion: string;
    tier: ModelTier;
    system: string;
    prompt: string;
    schema: T;
    context: AiTaskContext;
    /** Cache TTL in seconds; 0 disables caching. */
    cacheTtl?: number;
    maxTokens?: number;
}

/**
 * Dedicated procurement AI service (spec §66). All OpenAI usage goes through here:
 * versioned prompts, schema-validated output, model selection by task complexity,
 * input truncation, response caching and per-organization usage/cost logging.
 */
@Injectable()
export class ProcurementAiService {
    private readonly logger = new Logger(ProcurementAiService.name);
    private readonly models: Record<ModelTier, string>;
    private readonly maxInputChars: number;
    private readonly cacheTtl: number;

    constructor(
        private readonly ai: AiService,
        private readonly prisma: PrismaService,
        private readonly redis: RedisService,
        private readonly quota: AiQuotaService,
        configService: ConfigService,
    ) {
        this.models = {
            fast: configService.get<string>('AI_MODEL_FAST') ?? 'gpt-4o-mini',
            smart: configService.get<string>('AI_MODEL_SMART') ?? 'gpt-4o',
        };
        this.maxInputChars = Number(configService.get('AI_MAX_INPUT_CHARS') ?? 24000);
        this.cacheTtl = Number(configService.get('AI_CACHE_TTL_SECONDS') ?? 86400);
    }

    get isConfigured(): boolean {
        return this.ai.isConfigured;
    }

    modelFor(tier: ModelTier): string {
        return this.models[tier];
    }

    /** The language of a generation: the one picked for it, else the user's preference, else Greek. */
    async resolveLanguage(userId?: string | null, requested?: Language | null): Promise<Language> {
        if (requested) return requested;
        if (!userId) return Language.el;
        const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { language: true } });
        return user?.language ?? Language.el;
    }

    // ── Task methods ──────────────────────────────────────────────────────

    summarizeOpportunity(context: string, ctx: AiTaskContext): Promise<AiResult<OpportunitySummary>> {
        return this.run({ feature: 'summary', promptVersion: PromptVersions.SUMMARY, tier: 'fast', system: SystemPrompts.SUMMARY, prompt: context, schema: OpportunitySummarySchema, context: ctx });
    }

    analyzeRequirements(context: string, ctx: AiTaskContext): Promise<AiResult<Requirements>> {
        return this.run({ feature: 'requirements', promptVersion: PromptVersions.REQUIREMENTS, tier: 'smart', system: SystemPrompts.REQUIREMENTS, prompt: context, schema: RequirementsSchema, context: ctx, maxTokens: 4000 });
    }

    calculateMatch(context: string, ctx: AiTaskContext): Promise<AiResult<MatchExplanation>> {
        return this.run({ feature: 'match', promptVersion: PromptVersions.MATCH, tier: 'fast', system: SystemPrompts.MATCH, prompt: context, schema: MatchExplanationSchema, context: ctx });
    }

    analyzeBid(context: string, ctx: AiTaskContext): Promise<AiResult<BidAnalysisOutput>> {
        return this.run({ feature: 'bid_analysis', promptVersion: PromptVersions.BID, tier: 'smart', system: SystemPrompts.BID, prompt: context, schema: BidAnalysisSchema, context: ctx, cacheTtl: 0 });
    }

    recommendPrice(context: string, ctx: AiTaskContext): Promise<AiResult<PriceReasoning>> {
        return this.run({ feature: 'price', promptVersion: PromptVersions.PRICE, tier: 'fast', system: SystemPrompts.PRICE, prompt: context, schema: PriceReasoningSchema, context: ctx, cacheTtl: 0 });
    }

    generateProposal(context: string, ctx: AiTaskContext): Promise<AiResult<ProposalDraft>> {
        return this.run({ feature: 'proposal', promptVersion: PromptVersions.PROPOSAL, tier: 'smart', system: SystemPrompts.PROPOSAL, prompt: context, schema: ProposalDraftSchema, context: ctx, cacheTtl: 0, maxTokens: 8000 });
    }

    regenerateSection(context: string, key: ProposalSectionKey, ctx: AiTaskContext): Promise<AiResult<{ content: string }>> {
        return this.run({
            feature: 'proposal_section',
            promptVersion: PromptVersions.PROPOSAL_SECTION,
            tier: 'smart',
            system: SystemPrompts.PROPOSAL,
            prompt: `${context}\n\nRewrite ONLY the section "${key}". Return its Markdown content.`,
            schema: ProposalSectionSchema,
            context: ctx,
            cacheTtl: 0,
            maxTokens: 2500,
        });
    }

    suggestOrganizationOffer(context: string, ctx: AiTaskContext): Promise<AiResult<OrganizationOffer>> {
        return this.run({ feature: 'org_offer', promptVersion: PromptVersions.ORG_OFFER, tier: 'fast', system: SystemPrompts.ORG_OFFER, prompt: context, schema: OrganizationOfferSchema, context: ctx, cacheTtl: 3600 });
    }

    suggestProject(context: string, ctx: AiTaskContext): Promise<AiResult<ProjectSuggestion>> {
        return this.run({ feature: 'project_setup', promptVersion: PromptVersions.PROJECT_SETUP, tier: 'smart', system: SystemPrompts.PROJECT_SETUP, prompt: context, schema: ProjectSuggestionSchema, context: ctx, cacheTtl: 0, maxTokens: 2500 });
    }

    /** Shared (org-agnostic) summary of a consultation's public comments. The caller stores the result; no response caching here. */
    summarizeConsultationComments(context: string, ctx: AiTaskContext): Promise<AiResult<ConsultationCommentSummary>> {
        return this.run({
            feature: 'consultation_comments',
            promptVersion: PromptVersions.CONSULTATION_COMMENTS,
            tier: 'fast',
            system: SystemPrompts.CONSULTATION_COMMENTS,
            prompt: context,
            schema: ConsultationCommentSummarySchema,
            context: ctx,
            cacheTtl: 0,
            maxTokens: 1800,
        });
    }

    interpretSearch(context: string, ctx: AiTaskContext): Promise<AiResult<SearchInterpretation>> {
        return this.run({ feature: 'search', promptVersion: PromptVersions.SEARCH, tier: 'fast', system: SystemPrompts.SEARCH, prompt: context, schema: SearchInterpretationSchema, context: ctx, cacheTtl: 3600 });
    }

    answerProcurementQuestion(context: string, ctx: AiTaskContext): Promise<AiResult<GroundedAnswer>> {
        return this.run({ feature: 'assistant', promptVersion: PromptVersions.ANSWER, tier: 'smart', system: SystemPrompts.ANSWER, prompt: context, schema: GroundedAnswerSchema, context: ctx, cacheTtl: 0, maxTokens: 2500 });
    }

    analyzeDocument(context: string, ctx: AiTaskContext): Promise<AiResult<DocumentAnalysisOutput>> {
        return this.run({ feature: 'document_analysis', promptVersion: PromptVersions.DOCUMENT, tier: 'smart', system: SystemPrompts.DOCUMENT, prompt: context, schema: DocumentAnalysisSchema, context: ctx, maxTokens: 4000 });
    }

    answerDocumentQuestion(context: string, ctx: AiTaskContext): Promise<AiResult<DocumentAnswer>> {
        return this.run({ feature: 'document_qa', promptVersion: PromptVersions.DOCUMENT_QA, tier: 'fast', system: SystemPrompts.DOCUMENT_QA, prompt: context, schema: DocumentAnswerSchema, context: ctx, cacheTtl: 3600 });
    }

    /** Embeddings for semantic matching (batched; logged as a single usage row). */
    async embed(texts: string[], ctx: AiCallContext, feature = 'embedding'): Promise<number[][]> {
        if (!texts.length) return [];
        this.assertConfigured();
        await this.enforceQuota(feature, 'embedding', ctx);
        const started = Date.now();
        try {
            const result = await this.ai.embedTexts(texts);
            this.logUsage({ feature, model: result.model, inputTokens: result.usage.inputTokens, outputTokens: 0, cost: result.usage.totalCost, cached: false, success: true, latency: Date.now() - started }, ctx);
            return result.embeddings;
        } catch (error) {
            this.logUsage({ feature, model: 'embedding', inputTokens: 0, outputTokens: 0, cost: 0, cached: false, success: false, latency: Date.now() - started, error: error.message }, ctx);
            throw error;
        }
    }

    // ── Core runner ───────────────────────────────────────────────────────

    private async run<T extends z.ZodTypeAny>(options: RunOptions<T>): Promise<AiResult<z.infer<T>>> {
        this.assertConfigured();
        const model = this.models[options.tier];
        const prompt = truncate(options.prompt, this.maxInputChars);
        const language = options.context.language;
        const system = `${options.system}\n\n${OutputLanguageInstructions[language]}`;
        const ttl = options.cacheTtl ?? this.cacheTtl;
        const cacheKey = `ai:${options.feature}:${sha256(stableStringify({ v: options.promptVersion, model, language, prompt }))}`;

        if (ttl > 0) {
            const cached = await this.redis.get<{ output: z.infer<T>; generatedAt: string }>(cacheKey);
            if (cached) {
                this.logUsage({ feature: options.feature, model, promptVersion: options.promptVersion, inputTokens: 0, outputTokens: 0, cost: 0, cached: true, success: true, latency: 0 }, options.context);
                return { output: cached.output, model, promptVersion: options.promptVersion, language, cached: true, generatedAt: new Date(cached.generatedAt) };
            }
        }

        await this.enforceQuota(options.feature, model, options.context, options.promptVersion);
        const started = Date.now();
        try {
            const result = await this.ai.generateStructured({ model, system, prompt, schema: options.schema, maxTokens: options.maxTokens ?? 2000 });
            const generatedAt = new Date();
            if (ttl > 0) await this.redis.set(cacheKey, { output: result.object, generatedAt }, ttl);
            this.logUsage(
                { feature: options.feature, model, promptVersion: options.promptVersion, inputTokens: result.usage.inputTokens, outputTokens: result.usage.outputTokens, cost: result.usage.totalCost, cached: false, success: true, latency: Date.now() - started },
                options.context,
            );
            return { output: result.object, model, promptVersion: options.promptVersion, language, cached: false, generatedAt };
        } catch (error) {
            this.logUsage({ feature: options.feature, model, promptVersion: options.promptVersion, inputTokens: 0, outputTokens: 0, cost: 0, cached: false, success: false, latency: Date.now() - started, error: error.message }, options.context);
            this.logger.error(`AI ${options.feature} failed: ${error.message}`);
            throw new ServiceUnavailableException('AI analysis is temporarily unavailable. Please try again.');
        }
    }

    /** Rejects (and records the attempt) when the calling organization has reached a monthly AI limit. */
    private async enforceQuota(feature: string, model: string, ctx: AiCallContext, promptVersion?: string) {
        if (!ctx.organizationId) return;
        try {
            await this.quota.assertWithinLimits(ctx.organizationId);
        } catch (error) {
            // Background jobs retry often; record a blocked attempt at most once per org/feature per window.
            const throttleKey = `ai-blocked-logged:${ctx.organizationId}:${feature}`;
            if (!(await this.redis.get(throttleKey))) {
                await this.redis.set(throttleKey, 1, BLOCKED_LOG_WINDOW_SECONDS);
                this.logUsage({ feature, model, promptVersion, inputTokens: 0, outputTokens: 0, cost: 0, cached: false, success: false, blocked: true, latency: 0, error: error.message }, ctx);
            }
            throw error;
        }
    }

    private assertConfigured() {
        if (!this.ai.isConfigured) throw new ServiceUnavailableException('AI features are not configured on this server');
    }

    private logUsage(
        entry: { feature: string; model: string; promptVersion?: string; inputTokens: number; outputTokens: number; cost: number; cached: boolean; success: boolean; blocked?: boolean; latency: number; error?: string },
        ctx: AiCallContext,
    ) {
        setImmediate(async () => {
            try {
                await this.prisma.aiUsageLog.create({
                    data: {
                        organization_id: ctx.organizationId ?? null,
                        user_id: ctx.userId ?? null,
                        feature: entry.feature,
                        model: entry.model,
                        input_tokens: entry.inputTokens,
                        output_tokens: entry.outputTokens,
                        cost: entry.cost,
                        cached: entry.cached,
                        success: entry.success,
                        latency_ms: entry.latency,
                        error: entry.error?.slice(0, 500),
                        prompt_version: entry.promptVersion ?? null,
                        blocked: entry.blocked ?? false,
                    },
                });
                if (ctx.organizationId && !entry.cached && !entry.blocked) await this.quota.recordUsage(ctx.organizationId);
            } catch {
                /* usage logging must never break a request */
            }
        });
    }
}
