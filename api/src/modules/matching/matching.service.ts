import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Language, Prisma, ProcurementStage, ProcurementStatus, ProjectStatus } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { RedisService } from '@/core/databases/redis/redis.service';
import { AiJobNames, MatchingJobNames, Queues } from '@/core/queues/queues.constants';
import { FilterBuilderService } from '@/modules/filters/filter-builder.service';
import { ProcurementAiService } from '@/modules/ai/procurement-ai.service';
import { formatOpportunity, formatOrganization, formatProject } from '@/modules/ai/utils/ai-context.utils';
import { NotificationsService } from '@/modules/notifications/notifications.service';
import { cosineSimilarity, round } from '@/shared/utils/text/stats.utils';
import { stableHash } from '@/shared/utils/text/hash.utils';
import { MatchCriteria, scoreMatch } from './utils/match-scoring.utils';

const DAY_MS = 86_400_000;
const REMATCH_WINDOW_DAYS = 120;
const REMATCH_PAGE = 500;
const AI_MATCHES_PER_RUN = 25;

const MATCH_OPPORTUNITY_SELECT = {
    id: true,
    title: true,
    description: true,
    cpv_codes: true,
    estimated_value: true,
    region_code: true,
    status: true,
    stage: true,
    submission_deadline: true,
    content_hash: true,
    embedding: true,
    embedding_hash: true,
} satisfies Prisma.OpportunitySelect;

type MatchOpportunity = Prisma.OpportunityGetPayload<{ select: typeof MATCH_OPPORTUNITY_SELECT }>;

type ProjectWithContext = Prisma.ProjectGetPayload<{
    include: { filters: true; organization: true };
}>;

/**
 * Project ↔ opportunity matching (spec §18). Candidate selection uses the project's
 * filter trees compiled to SQL; scoring is deterministic and explainable; optional AI
 * refinement adds semantic analysis for the most promising matches only (cost control).
 */

const EMBEDDING_WRITE_CHUNK = 10;
@Injectable()
export class MatchingService {
    private readonly logger = new Logger(MatchingService.name);
    private readonly aiMinRuleScore: number;

    constructor(
        private readonly prisma: PrismaService,
        private readonly redis: RedisService,
        private readonly filters: FilterBuilderService,
        private readonly ai: ProcurementAiService,
        private readonly notifications: NotificationsService,
        configService: ConfigService,
        @InjectQueue(Queues.MATCHING) private readonly matchingQueue: Queue,
        @InjectQueue(Queues.AI) private readonly aiQueue: Queue,
    ) {
        this.aiMinRuleScore = Number(configService.get('AI_AUTO_MATCH_MIN_RULE_SCORE') ?? 45);
    }

    async enqueueProject(projectId: string) {
        await this.matchingQueue.add(MatchingJobNames.MATCH_PROJECT, { projectId }, { jobId: `match-project-${projectId}-${Math.floor(Date.now() / 60_000)}` });
    }

    /** Matches newly imported/changed opportunities against every active project. */
    async matchOpportunities(opportunityIds: string[]): Promise<number> {
        if (!opportunityIds.length) return 0;
        const projects = await this.prisma.project.findMany({
            where: { status: ProjectStatus.ACTIVE, filters: { some: { is_active: true } } },
            include: { filters: { where: { is_active: true } }, organization: true },
        });
        let total = 0;
        for (const project of projects) {
            total += await this.matchProjectAgainst(project, { id: { in: opportunityIds } });
        }
        return total;
    }

    /** Full (re)match of one project over recent biddable/upcoming opportunities. */
    async matchProject(projectId: string): Promise<number> {
        const project = await this.prisma.project.findUnique({ where: { id: projectId }, include: { filters: { where: { is_active: true } }, organization: true } });
        if (!project || project.status !== ProjectStatus.ACTIVE) return 0;

        const since = new Date(Date.now() - REMATCH_WINDOW_DAYS * DAY_MS);
        const base: Prisma.OpportunityWhereInput = {
            OR: [{ status: { in: [ProcurementStatus.ACTIVE, ProcurementStatus.UPCOMING] } }, { published_at: { gte: since } }],
        };
        let cursor: string | undefined;
        let total = 0;
        for (let i = 0; i < 40; i++) {
            const page = await this.prisma.opportunity.findMany({ where: base, select: { id: true }, orderBy: { id: 'asc' }, take: REMATCH_PAGE, ...(cursor && { skip: 1, cursor: { id: cursor } }) });
            if (!page.length) break;
            total += await this.matchProjectAgainst(project, { id: { in: page.map((p) => p.id) } }, false);
            cursor = page[page.length - 1].id;
            if (page.length < REMATCH_PAGE) break;
        }
        await this.prisma.project.update({ where: { id: projectId }, data: { last_matched_at: new Date() } });
        return total;
    }

    private async matchProjectAgainst(project: ProjectWithContext, scope: Prisma.OpportunityWhereInput, notify = true): Promise<number> {
        if (!project.filters.length) return 0;
        const stages = project.stages.length ? project.stages : [ProcurementStage.TENDER];
        const filterWhere = project.filters.map((f) => this.filters.toOpportunityWhere(this.filters.parse(f.definition)));
        const candidates = await this.prisma.opportunity.findMany({
            where: { AND: [scope, { stage: { in: stages } }, filterWhere.length === 1 ? filterWhere[0] : { OR: filterWhere }] },
            select: MATCH_OPPORTUNITY_SELECT,
            take: 2000,
        });
        if (!candidates.length) return 0;

        const criteria = this.buildCriteria(project);
        const filterVersion = stableHash(project.filters.map((f) => [f.id, f.version]));
        const projectEmbedding = await this.projectEmbedding(project, criteria, filterVersion);
        if (projectEmbedding) await this.ensureEmbeddings(candidates, project.organization_id);

        const existing = await this.prisma.opportunityMatch.findMany({
            where: { project_id: project.id, opportunity_id: { in: candidates.map((c) => c.id) } },
            select: { id: true, opportunity_id: true, source_data_version: true, ai_score: true },
        });
        const existingByOpp = new Map(existing.map((e) => [e.opportunity_id, e]));
        const newMatches: { matchId: string; opportunityId: string; score: number; estimatedValue: number | null }[] = [];
        const aiCandidates: string[] = [];

        for (const opp of candidates) {
            const version = `${opp.content_hash}:${filterVersion}`;
            const current = existingByOpp.get(opp.id);
            if (current?.source_data_version === version) continue;

            const similarity = projectEmbedding && opp.embedding?.length ? cosineSimilarity(projectEmbedding, opp.embedding) : null;
            const rule = scoreMatch(opp, criteria, similarity);
            const data = {
                rule_score: rule.score,
                score: current?.ai_score ? Math.round(rule.score * 0.4 + current.ai_score * 0.6) : rule.score,
                breakdown: { factors: rule.breakdown, semantic_similarity: round(similarity, 3) } as unknown as Prisma.InputJsonValue,
                risk_level: rule.riskLevel,
                source_data_version: version,
                generated_at: new Date(),
            };

            const saved = current
                ? await this.prisma.opportunityMatch.update({ where: { id: current.id }, data: { ...data, ai_score: null, explanation: Prisma.DbNull, explanation_language: null, generated_by_ai: false, score: rule.score } })
                : await this.prisma.opportunityMatch.create({ data: { ...data, organization_id: project.organization_id, project_id: project.id, opportunity_id: opp.id } });

            if (!current) newMatches.push({ matchId: saved.id, opportunityId: opp.id, score: saved.score, estimatedValue: opp.estimated_value });
            if (rule.score >= this.aiMinRuleScore && (opp.status === ProcurementStatus.ACTIVE || opp.status === ProcurementStatus.UPCOMING)) aiCandidates.push(saved.id);
        }

        if (notify && newMatches.length) {
            await this.notifications.dispatchMatchEvents(project.organization_id, project.id, project.name, newMatches);
        }
        if (this.ai.isConfigured && aiCandidates.length) {
            for (const matchId of aiCandidates.slice(0, AI_MATCHES_PER_RUN)) {
                await this.aiQueue.add(AiJobNames.PROJECT_AI_MATCH, { matchId }, { jobId: `ai-match-${matchId}`, attempts: 2 });
            }
        }
        return newMatches.length;
    }

    /**
     * AI refinement of a match: semantic score + explanation (why, requirements, risks). The explanation is written in the
     * picked language; background runs use the language of whoever asked (else the project creator's preference).
     */
    async refineWithAi(matchId: string, ctx: { userId?: string; language?: Language } = {}) {
        const match = await this.prisma.opportunityMatch.findUnique({
            where: { id: matchId },
            include: { project: { include: { filters: { where: { is_active: true } }, organization: true, created_by: { select: { language: true } } } }, opportunity: { include: { authority: true } } },
        });
        if (!match) throw new NotFoundException('Match not found');
        const criteria = this.buildCriteria(match.project);
        const breakdown = (match.breakdown as any)?.factors ?? [];
        const cpvLabels = await this.cpvLabels(match.opportunity.cpv_codes);
        const prompt = [
            formatProject(match.project, { ...criteria, semantic: match.project.filters.map((f) => f.semantic_criteria).filter(Boolean) as string[] }),
            formatOrganization(match.project.organization),
            formatOpportunity(match.opportunity, cpvLabels),
            `## Rule-based score: ${match.rule_score}/100`,
            breakdown.map((b: any) => `- ${b.label}: ${b.score}/${b.max} — ${b.detail}`).join('\n'),
        ].join('\n\n');

        const language = ctx.language ?? (ctx.userId ? await this.ai.resolveLanguage(ctx.userId) : match.project.created_by.language);
        const result = await this.ai.calculateMatch(prompt, { organizationId: match.organization_id, userId: ctx.userId, language });
        const aiScore = result.output.score;
        return this.prisma.opportunityMatch.update({
            where: { id: matchId },
            data: {
                ai_score: aiScore,
                score: Math.round(match.rule_score * 0.4 + aiScore * 0.6),
                explanation: result.output as unknown as Prisma.InputJsonValue,
                explanation_language: language,
                risk_level: result.output.risk_level,
                generated_by_ai: true,
                model: result.model,
                generated_at: result.generatedAt,
            },
        });
    }

    buildCriteria(project: ProjectWithContext): MatchCriteria {
        const merged = { keywords: [] as string[], phrases: [] as string[], cpvs: [] as string[], cpvTrees: [] as string[], regions: [] as string[], budgetMin: undefined as number | undefined, budgetMax: undefined as number | undefined };
        for (const f of project.filters) {
            const c = this.filters.collect(this.filters.parse(f.definition));
            merged.keywords.push(...c.keywords);
            merged.phrases.push(...c.phrases);
            merged.cpvs.push(...c.cpvs);
            merged.cpvTrees.push(...c.cpvTrees);
            merged.regions.push(...c.regions);
            merged.budgetMin = merged.budgetMin ?? c.budgetMin;
            merged.budgetMax = merged.budgetMax ?? c.budgetMax;
        }
        const org = project.organization;
        return {
            ...merged,
            orgCpvs: org.cpv_codes,
            orgRegions: org.geographic_coverage,
            orgCapabilities: [...org.capabilities, ...org.services, ...org.products, ...org.keywords],
        };
    }

    private async projectEmbedding(project: ProjectWithContext, criteria: MatchCriteria, filterVersion: string): Promise<number[] | null> {
        if (!this.ai.isConfigured) return null;
        const org = project.organization;
        const text = [
            project.name,
            project.description,
            project.goals,
            ...project.filters.map((f) => f.semantic_criteria),
            criteria.keywords.join(', '),
            org.description,
            org.services.join(', '),
            org.capabilities.join(', '),
            org.products.join(', '),
        ]
            .filter(Boolean)
            .join('\n');
        const key = `project-embedding:${project.id}:${stableHash({ filterVersion, text })}`;
        try {
            return await this.redis.remember(key, 7 * 24 * 3600, async () => (await this.ai.embed([text], { organizationId: project.organization_id }, 'project_embedding'))[0]);
        } catch (error) {
            this.logger.warn(`Project embedding unavailable: ${error.message}`);
            return null;
        }
    }

    /** Embeds opportunities whose content changed since their last embedding. */
    async ensureEmbeddings(opps: MatchOpportunity[], organizationId?: string) {
        const stale = opps.filter((o) => o.embedding_hash !== o.content_hash);
        if (!stale.length || !this.ai.isConfigured) return;
        try {
            const vectors = await this.ai.embed(
                stale.map((o) => `${o.title}\n${o.description ?? ''}\nCPV: ${o.cpv_codes.join(', ')}`.slice(0, 4000)),
                { organizationId: organizationId ?? null },
                'opportunity_embedding',
            );
            // Independent row writes in small parallel chunks: no long-lived transaction (remote DB
            // latency would expire it and discard already-paid-for embeddings).
            for (let start = 0; start < stale.length; start += EMBEDDING_WRITE_CHUNK) {
                await Promise.all(
                    stale.slice(start, start + EMBEDDING_WRITE_CHUNK).map((o, j) =>
                        this.prisma.opportunity.update({ where: { id: o.id }, data: { embedding: vectors[start + j], embedding_hash: o.content_hash } }),
                    ),
                );
            }
            stale.forEach((o, i) => {
                o.embedding = vectors[i];
                o.embedding_hash = o.content_hash;
            });
        } catch (error) {
            this.logger.warn(`Opportunity embeddings failed: ${error.message}`);
        }
    }

    private async cpvLabels(codes: string[]): Promise<Record<string, string>> {
        if (!codes.length) return {};
        const rows = await this.prisma.cpv.findMany({ where: { code: { in: codes } }, select: { code: true, description_en: true, description_el: true } });
        return Object.fromEntries(rows.map((r) => [r.code, r.description_en ?? r.description_el]));
    }
}
