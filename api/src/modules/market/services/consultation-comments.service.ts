import { ConflictException, Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConsultationStatus, Language } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { ConsultationsAdapter } from '@/integrations/procurement/adapters/consultations/consultations.adapter';
import { SourceCodes } from '@/integrations/procurement/interfaces/procurement-source.interface';
import { ProcurementAiService } from '@/modules/ai/procurement-ai.service';
import { paginate, skipTake } from '@/shared/utils/pagination/pagination.utils';
import { truncate } from '@/shared/utils/text/text.utils';

/** A summary needs at least this many public comments; fewer carry too little signal to justify an AI call. */
export const MIN_COMMENTS_FOR_SUMMARY = 3;
/** After a summary is generated, wait at least this long before another one, even if the comment count changed. */
const SUMMARY_COOLDOWN_MS = 10 * 60_000;
/** Only one generation per consultation at a time; the lock expires on its own if a run dies. */
const SUMMARY_LOCK_MS = 3 * 60_000;
/** Comments are copied from the portal lazily: re-read at most this often while a consultation is open / once closed. */
const SYNC_TTL_OPEN_MS = 10 * 60_000;
const SYNC_TTL_CLOSED_MS = 24 * 60 * 60_000;
/** Generation always wants a fresh count, but reuses a sync younger than this to avoid hammering the portal. */
const SYNC_MIN_AGE_FOR_GENERATION_MS = 60_000;

/** Scheduled refresh: at most this many consultations per run, with a pause between portal requests. */
const SCHEDULED_SYNC_BATCH = 100;
const SCHEDULED_SYNC_PAUSE_MS = 150;
/** A consultation that closed within this window still gets one final sync after its deadline. */
const RECENTLY_CLOSED_WINDOW_MS = 36 * 60 * 60_000;

const PROMPT_MAX_COMMENTS = 100;
const PROMPT_CHAR_BUDGET = 18_000;

export type SummaryBlockReason = 'NO_COMMENTS' | 'TOO_FEW_COMMENTS' | 'UP_TO_DATE' | 'COOLDOWN' | 'IN_PROGRESS';

const BLOCK_MESSAGES: Record<SummaryBlockReason, string> = {
    NO_COMMENTS: 'There are no public comments to summarize yet.',
    TOO_FEW_COMMENTS: `A summary needs at least ${MIN_COMMENTS_FOR_SUMMARY} public comments.`,
    UP_TO_DATE: 'The summary is already up to date. A new one can be generated once the number of comments changes.',
    COOLDOWN: 'A summary was generated very recently. Please try again in a few minutes.',
    IN_PROGRESS: 'A summary is already being generated. Please wait a moment.',
};

interface SyncTarget {
    id: string;
    status: ConsultationStatus;
    source_code: string;
    source_record_id: string;
    comments_synced_at: Date | null;
}

/**
 * Public comments on preliminary market consultations, and the shared AI summary of them.
 * The summary is public-data analysis: stored once per consultation, readable by everyone and linked
 * to no user or organization. Generation is guarded so it can never run "for no reason".
 */
@Injectable()
export class ConsultationCommentsService {
    private readonly logger = new Logger(ConsultationCommentsService.name);
    private readonly inflightSyncs = new Map<string, Promise<Date | null>>();

    constructor(
        private readonly prisma: PrismaService,
        private readonly adapter: ConsultationsAdapter,
        private readonly ai: ProcurementAiService,
    ) {}

    // ── Comments ──────────────────────────────────────────────────────────

    async list(consultationId: string, page: number, limit: number) {
        const consultation = await this.getSyncTarget(consultationId);
        let syncedAt = consultation.comments_synced_at;
        let sourceUnavailable = false;
        try {
            syncedAt = (await this.sync(consultation)) ?? syncedAt;
        } catch (error) {
            // Serve whatever was copied earlier; the page still works when the portal is down.
            sourceUnavailable = true;
            this.logger.warn(`Comment sync failed for consultation ${consultationId}: ${error.message}`);
        }
        const [rows, total] = await Promise.all([
            this.prisma.consultationComment.findMany({
                where: { consultation_id: consultationId },
                orderBy: [{ posted_at: { sort: 'desc', nulls: 'last' } }, { id: 'asc' }],
                ...skipTake(page, limit),
                select: { id: true, author_name: true, title: true, body: true, posted_at: true },
            }),
            this.prisma.consultationComment.count({ where: { consultation_id: consultationId } }),
        ]);
        return { ...paginate(rows, total, page, limit), synced_at: syncedAt, source_unavailable: sourceUnavailable };
    }

    // ── Summary ───────────────────────────────────────────────────────────

    /**
     * The stored summary plus whether (and why not) a new one may be generated. Never calls the AI. The comment count it
     * reports is kept as fresh as the comments list: it goes through the same TTL-gated sync, and a sync already running
     * for the list is shared, so both panels always agree.
     */
    async getSummaryStatus(consultationId: string, userId?: string, requestedLanguage?: Language) {
        const language = await this.ai.resolveLanguage(userId, requestedLanguage);
        const target = await this.getSyncTarget(consultationId);
        try {
            await this.sync(target);
        } catch (error) {
            this.logger.warn(`Comment sync failed for consultation ${consultationId}: ${error.message}`);
        }
        const consultation = await this.prisma.consultation.findUnique({
            where: { id: consultationId },
            select: { comment_count: true, summary_lock_until: true, comment_summaries: { where: { language } } },
        });
        if (!consultation) throw new NotFoundException('Consultation not found');
        return this.toStatus(consultation.comment_count, consultation.summary_lock_until, consultation.comment_summaries[0] ?? null, language);
    }

    /** Summaries are kept per language: each language has its own "up to date" and cooldown state. */
    async generateSummary(consultationId: string, ctx: { organizationId: string; userId: string }, requestedLanguage?: Language) {
        const language = await this.ai.resolveLanguage(ctx.userId, requestedLanguage);
        const target = await this.getSyncTarget(consultationId);

        // 1) Always decide on a fresh comment count, never on a stale one.
        try {
            await this.sync(target, SYNC_MIN_AGE_FOR_GENERATION_MS);
        } catch (error) {
            this.logger.warn(`Comment sync before summary failed for ${consultationId}: ${error.message}`);
            throw new ServiceUnavailableException('Could not verify the latest comments on the official portal. Please try again later.');
        }

        // 2) One generation at a time per consultation (atomic compare-and-set on the lock column).
        const now = new Date();
        const locked = await this.prisma.consultation.updateMany({
            where: { id: consultationId, OR: [{ summary_lock_until: null }, { summary_lock_until: { lt: now } }] },
            data: { summary_lock_until: new Date(now.getTime() + SUMMARY_LOCK_MS) },
        });
        if (locked.count === 0) this.block('IN_PROGRESS');

        try {
            // 3) Re-check the rules under the lock, against the data we are about to summarize.
            const current = await this.prisma.consultation.findUniqueOrThrow({
                where: { id: consultationId },
                select: { title: true, description: true, authority_name: true, reference_number: true, comment_count: true, comment_summaries: { where: { language } } },
            });
            const reason = this.blockReason(current.comment_count, null, current.comment_summaries[0] ?? null);
            if (reason) this.block(reason);

            const comments = await this.prisma.consultationComment.findMany({
                where: { consultation_id: consultationId },
                orderBy: [{ posted_at: { sort: 'desc', nulls: 'last' } }, { id: 'asc' }],
                take: PROMPT_MAX_COMMENTS,
                select: { author_name: true, title: true, body: true, posted_at: true },
            });
            const total = current.comment_count;

            // The AI call is attributed to the caller's org/user only for quota and usage accounting; the stored summary is not.
            const { output, model, promptVersion, generatedAt } = await this.ai.summarizeConsultationComments(this.buildPrompt(current, comments.reverse(), total), { ...ctx, language });

            const saved = await this.prisma.consultationCommentSummary.upsert({
                where: { consultation_id_language: { consultation_id: consultationId, language } },
                create: { consultation_id: consultationId, language, summary: output.summary.trim(), key_points: output.key_points, comment_count: total, model, prompt_version: promptVersion, generated_at: generatedAt },
                update: { summary: output.summary.trim(), key_points: output.key_points, comment_count: total, model, prompt_version: promptVersion, generated_at: generatedAt },
            });
            return this.toStatus(total, null, saved, language);
        } finally {
            await this.prisma.consultation.update({ where: { id: consultationId }, data: { summary_lock_until: null } }).catch(() => undefined);
        }
    }

    // ── Scheduled refresh ─────────────────────────────────────────────────

    /**
     * Background job: keeps comments current without anyone opening the page.
     *  - open consultations whose copy is older than the open-consultation TTL, least recently synced first;
     *  - consultations that closed in the last 36 hours and have not been synced since their deadline, so comments
     *    posted just before closing are captured exactly once.
     * Sequential with a small pause, and capped per run, to stay gentle on the government portal.
     */
    async syncDueConsultations() {
        const now = new Date();
        const staleBefore = new Date(now.getTime() - SYNC_TTL_OPEN_MS);
        const recentlyClosedSince = new Date(now.getTime() - RECENTLY_CLOSED_WINDOW_MS);
        const select = { id: true, status: true, source_code: true, source_record_id: true, comments_synced_at: true, comment_count: true } as const;

        const open = await this.prisma.consultation.findMany({
            where: { source_code: SourceCodes.CONSULTATIONS, status: ConsultationStatus.OPEN, OR: [{ comments_synced_at: null }, { comments_synced_at: { lt: staleBefore } }] },
            orderBy: { comments_synced_at: { sort: 'asc', nulls: 'first' } },
            take: SCHEDULED_SYNC_BATCH,
            select,
        });
        const finalSync = await this.prisma.consultation.findMany({
            where: {
                source_code: SourceCodes.CONSULTATIONS,
                status: ConsultationStatus.CLOSED,
                comment_deadline: { gte: recentlyClosedSince, lt: now },
                OR: [{ comments_synced_at: null }, { comments_synced_at: { lt: this.prisma.consultation.fields.comment_deadline } }],
            },
            take: SCHEDULED_SYNC_BATCH,
            select,
        });

        const result = { checked: 0, synced: 0, failed: 0, comments_added: 0 };
        const jobs = [...open.map((c) => ({ c, maxAgeMs: SYNC_TTL_OPEN_MS })), ...finalSync.map((c) => ({ c, maxAgeMs: 0 }))];
        for (const { c, maxAgeMs } of jobs) {
            result.checked++;
            try {
                await this.sync(c, maxAgeMs);
                const after = await this.prisma.consultation.findUnique({ where: { id: c.id }, select: { comment_count: true } });
                result.synced++;
                result.comments_added += Math.max(0, (after?.comment_count ?? c.comment_count) - c.comment_count);
            } catch (error) {
                result.failed++;
                this.logger.warn(`Scheduled comment sync failed for consultation ${c.id}: ${error.message}`);
            }
            await new Promise((resolve) => setTimeout(resolve, SCHEDULED_SYNC_PAUSE_MS));
        }
        if (result.checked) this.logger.log(`Consultation comments refreshed: ${JSON.stringify(result)}`);
        return result;
    }

    // ── Rules ─────────────────────────────────────────────────────────────

    /** Why a new summary may NOT be generated right now, or null when it may. The single source of truth for the guard. */
    private blockReason(commentCount: number, lockUntil: Date | null, summary: { comment_count: number; generated_at: Date } | null): SummaryBlockReason | null {
        if (lockUntil && lockUntil > new Date()) return 'IN_PROGRESS';
        if (commentCount === 0) return 'NO_COMMENTS';
        if (commentCount < MIN_COMMENTS_FOR_SUMMARY) return 'TOO_FEW_COMMENTS';
        if (summary) {
            // Only regenerate when the number of comments actually changed since the stored summary.
            if (summary.comment_count === commentCount) return 'UP_TO_DATE';
            if (summary.generated_at.getTime() + SUMMARY_COOLDOWN_MS > Date.now()) return 'COOLDOWN';
        }
        return null;
    }

    private block(reason: SummaryBlockReason): never {
        throw new ConflictException({ statusCode: 409, code: reason, message: BLOCK_MESSAGES[reason] });
    }

    private toStatus(
        commentCount: number,
        lockUntil: Date | null,
        summary: { summary: string; key_points: string[]; comment_count: number; model: string; generated_at: Date } | null,
        language: Language,
    ) {
        const reason = this.blockReason(commentCount, lockUntil, summary);
        return {
            language,
            summary: summary ? { summary: summary.summary, key_points: summary.key_points, comment_count: summary.comment_count, model: summary.model, generated_at: summary.generated_at } : null,
            comment_count: commentCount,
            can_generate: reason === null,
            reason,
            reason_message: reason ? BLOCK_MESSAGES[reason] : null,
            min_comments: MIN_COMMENTS_FOR_SUMMARY,
            retry_after: reason === 'COOLDOWN' && summary ? new Date(summary.generated_at.getTime() + SUMMARY_COOLDOWN_MS) : null,
        };
    }

    // ── Sync ──────────────────────────────────────────────────────────────

    private async getSyncTarget(id: string): Promise<SyncTarget> {
        const consultation = await this.prisma.consultation.findUnique({ where: { id }, select: { id: true, status: true, source_code: true, source_record_id: true, comments_synced_at: true } });
        if (!consultation) throw new NotFoundException('Consultation not found');
        return consultation;
    }

    /** Copies the consultation's public comments from the portal when the local copy is older than `maxAgeMs`. Concurrent callers share one fetch. */
    private sync(target: SyncTarget, maxAgeMs?: number): Promise<Date | null> {
        const ttl = maxAgeMs ?? (target.status === ConsultationStatus.OPEN ? SYNC_TTL_OPEN_MS : SYNC_TTL_CLOSED_MS);
        if (target.source_code !== SourceCodes.CONSULTATIONS) return Promise.resolve(target.comments_synced_at);
        if (target.comments_synced_at && Date.now() - target.comments_synced_at.getTime() < ttl) return Promise.resolve(target.comments_synced_at);

        const running = this.inflightSyncs.get(target.id);
        if (running) return running;
        const job = this.copyComments(target).finally(() => this.inflightSyncs.delete(target.id));
        this.inflightSyncs.set(target.id, job);
        return job;
    }

    private async copyComments(target: SyncTarget): Promise<Date> {
        const fetched = await this.adapter.getComments(target.source_record_id);
        const syncedAt = new Date();
        await this.prisma.$transaction([
            // Mirror the portal exactly: drop comments that were removed or rejected since the last sync.
            this.prisma.consultationComment.deleteMany({ where: { consultation_id: target.id, source_comment_id: { notIn: fetched.map((c) => c.sourceCommentId) } } }),
            this.prisma.consultationComment.createMany({
                data: fetched.map((c) => ({ consultation_id: target.id, source_comment_id: c.sourceCommentId, author_name: c.authorName?.slice(0, 200) ?? null, title: c.title?.slice(0, 500) ?? null, body: c.body.slice(0, 20_000), posted_at: c.postedAt })),
                skipDuplicates: true,
            }),
            this.prisma.consultation.update({ where: { id: target.id }, data: { comments_synced_at: syncedAt, comment_count: fetched.length } }),
        ]);
        return syncedAt;
    }

    // ── Prompt ────────────────────────────────────────────────────────────

    private buildPrompt(
        c: { title: string; description: string | null; authority_name: string | null; reference_number: string | null },
        comments: { author_name: string | null; title: string | null; body: string; posted_at: Date | null }[],
        total: number,
    ): string {
        const perComment = Math.min(1500, Math.max(300, Math.floor(PROMPT_CHAR_BUDGET / Math.max(1, comments.length))));
        const lines = comments.map((m, i) => {
            const meta = [m.author_name ?? 'Anonymous', m.posted_at?.toISOString().slice(0, 10)].filter(Boolean).join(' · ');
            return `[${i + 1}] ${meta}\n${m.title ? `${truncate(m.title, 200)}\n` : ''}${truncate(m.body, perComment)}`;
        });
        const header = [
            `Consultation: ${c.title}`,
            ...(c.reference_number ? [`Reference: ${c.reference_number}`] : []),
            ...(c.authority_name ? [`Contracting authority: ${c.authority_name}`] : []),
            ...(c.description ? [`Description: ${truncate(c.description, 1200)}`] : []),
            `Public comments: ${total} in total${comments.length < total ? `, the ${comments.length} most recent are shown` : ''}.`,
        ];
        return [...header, ...lines].join('\n\n');
    }
}
