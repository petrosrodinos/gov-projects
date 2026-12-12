// NestJS 12 and the generated Prisma client are ESM-only and cannot be loaded by this project's CommonJS jest setup.
// The rules under test are plain logic, so the framework/DB edges are replaced with minimal stand-ins.
jest.mock('@nestjs/common', () => {
    class HttpError extends Error {
        constructor(private readonly body: unknown) {
            super(typeof body === 'string' ? body : ((body as { message?: string })?.message ?? 'error'));
        }
        getResponse() {
            return this.body;
        }
    }
    return {
        Injectable: () => () => undefined,
        Logger: class {
            log() {}
            warn() {}
            error() {}
        },
        ConflictException: class ConflictException extends HttpError {},
        NotFoundException: class NotFoundException extends HttpError {},
        ServiceUnavailableException: class ServiceUnavailableException extends HttpError {},
    };
});
jest.mock('generated/prisma', () => ({ ConsultationStatus: { OPEN: 'OPEN', CLOSED: 'CLOSED', UNKNOWN: 'UNKNOWN' }, Language: { el: 'el', en: 'en' } }));
jest.mock('@/core/databases/prisma/prisma.service', () => ({ PrismaService: class {} }));
jest.mock('@/integrations/procurement/adapters/consultations/consultations.adapter', () => ({ ConsultationsAdapter: class {} }));
jest.mock('@/integrations/procurement/interfaces/procurement-source.interface', () => ({ SourceCodes: { CONSULTATIONS: 'CONSULTATIONS' } }));
jest.mock('@/modules/ai/procurement-ai.service', () => ({ ProcurementAiService: class {} }));

import { ConflictException, ServiceUnavailableException } from '@nestjs/common';
import { ConsultationStatus } from 'generated/prisma';
import { ConsultationCommentsService, MIN_COMMENTS_FOR_SUMMARY } from './consultation-comments.service';

const MIN = 60_000;

interface Row {
    id: string;
    status: ConsultationStatus;
    source_code: string;
    source_record_id: string;
    comments_synced_at: Date | null;
    comment_count: number;
    summary_lock_until: Date | null;
    title: string;
    description: string | null;
    authority_name: string | null;
    reference_number: string | null;
    /** The stored summaries, one per language (`language` defaults to Greek, the user's default). */
    comment_summary: { language?: string; summary: string; key_points: string[]; comment_count: number; model: string; generated_at: Date } | null;
    other_summaries?: { language: string; summary: string; key_points: string[]; comment_count: number; model: string; generated_at: Date }[];
}

/** In-memory stand-ins for Prisma / the portal adapter / the AI service: enough to exercise the guard rules. */
const setup = (overrides: Partial<Row> = {}, portalCommentCount = 5) => {
    const row: Row = {
        id: 'c1',
        status: ConsultationStatus.OPEN,
        source_code: 'CONSULTATIONS',
        source_record_id: '123',
        comments_synced_at: null,
        comment_count: 0,
        summary_lock_until: null,
        title: 'Draft specs',
        description: null,
        authority_name: 'Authority',
        reference_number: null,
        comment_summary: null,
        ...overrides,
    };
    const withSummaries = (args: any) => {
        const language = args?.select?.comment_summaries?.where?.language;
        const all = [...(row.comment_summary ? [{ language: 'el', ...row.comment_summary }] : []), ...(row.other_summaries ?? [])];
        return { ...row, comment_summaries: all.filter((s) => s.language === language) };
    };
    const stored = new Map<number, { author_name: string | null; title: string | null; body: string; posted_at: Date | null }>();

    const prisma: any = {
        consultation: {
            fields: { comment_deadline: 'comment_deadline-field-ref' },
            findMany: jest.fn(async () => []),
            findUnique: jest.fn(async (args: any) => withSummaries(args)),
            findUniqueOrThrow: jest.fn(async (args: any) => withSummaries(args)),
            updateMany: jest.fn(async ({ where, data }: any) => {
                const free = !row.summary_lock_until || row.summary_lock_until < where.OR[1].summary_lock_until.lt;
                if (!free) return { count: 0 };
                row.summary_lock_until = data.summary_lock_until;
                return { count: 1 };
            }),
            update: jest.fn(async ({ data }: any) => {
                Object.assign(row, data);
                return { ...row };
            }),
        },
        consultationComment: {
            deleteMany: jest.fn(async () => ({ count: 0 })),
            createMany: jest.fn(async ({ data }: any) => {
                data.forEach((d: any) => stored.set(d.source_comment_id, d));
                return { count: data.length };
            }),
            findMany: jest.fn(async () => [...stored.values()]),
            count: jest.fn(async () => stored.size),
        },
        consultationCommentSummary: {
            upsert: jest.fn(async ({ create }: any) => {
                row.comment_summary = { language: create.language, summary: create.summary, key_points: create.key_points, comment_count: create.comment_count, model: create.model, generated_at: create.generated_at };
                return row.comment_summary;
            }),
        },
        $transaction: jest.fn(async (ops: Promise<unknown>[]) => Promise.all(ops)),
    };
    const portal = Array.from({ length: portalCommentCount }, (_, i) => ({ sourceCommentId: i + 1, authorName: `Author ${i}`, title: null, body: `Comment ${i}`, postedAt: new Date() }));
    const adapter: any = { getComments: jest.fn(async () => portal) };
    const ai: any = {
        resolveLanguage: jest.fn(async (_userId: string, requested?: string) => requested ?? 'el'),
        summarizeConsultationComments: jest.fn(async () => ({ output: { summary: 'Overview', key_points: ['A', 'B'] }, model: 'test-model', promptVersion: 'v1', cached: false, generatedAt: new Date() })),
    };
    const service = new ConsultationCommentsService(prisma, adapter, ai);
    return { service, row, prisma, adapter, ai };
};

const ctx = { organizationId: 'org-1', userId: 'user-1' };
const reasonOf = async (p: Promise<unknown>) => {
    try {
        await p;
        return null;
    } catch (e) {
        return e instanceof ConflictException ? (e.getResponse() as { code: string }).code : e;
    }
};

describe('ConsultationCommentsService.generateSummary safety rules', () => {
    it('generates the first summary when enough comments exist, and stores it with no user/org link', async () => {
        const { service, ai, prisma, row } = setup({}, 5);
        const status = await service.generateSummary('c1', ctx);

        expect(ai.summarizeConsultationComments).toHaveBeenCalledTimes(1);
        expect(status.summary?.comment_count).toBe(5);
        expect(status.reason).toBe('UP_TO_DATE'); // now matches the live count, so a second click is refused
        const created = prisma.consultationCommentSummary.upsert.mock.calls[0][0].create;
        expect(Object.keys(created)).not.toEqual(expect.arrayContaining(['organization_id']));
        expect(Object.keys(created)).not.toEqual(expect.arrayContaining(['user_id']));
        expect(row.summary_lock_until).toBeNull(); // lock released
    });

    it('refuses when there are no comments', async () => {
        const { service, ai } = setup({}, 0);
        expect(await reasonOf(service.generateSummary('c1', ctx))).toBe('NO_COMMENTS');
        expect(ai.summarizeConsultationComments).not.toHaveBeenCalled();
    });

    it(`refuses below the minimum of ${MIN_COMMENTS_FOR_SUMMARY} comments`, async () => {
        const { service, ai } = setup({}, MIN_COMMENTS_FOR_SUMMARY - 1);
        expect(await reasonOf(service.generateSummary('c1', ctx))).toBe('TOO_FEW_COMMENTS');
        expect(ai.summarizeConsultationComments).not.toHaveBeenCalled();
    });

    it('refuses to regenerate when the comment count has not changed', async () => {
        const old = { summary: 'Old', key_points: [], comment_count: 5, model: 'm', generated_at: new Date(Date.now() - 60 * MIN) };
        const { service, ai } = setup({ comment_summary: old }, 5);
        expect(await reasonOf(service.generateSummary('c1', ctx))).toBe('UP_TO_DATE');
        expect(ai.summarizeConsultationComments).not.toHaveBeenCalled();
    });

    it('allows regeneration once the count changed and the cooldown passed', async () => {
        const old = { summary: 'Old', key_points: [], comment_count: 5, model: 'm', generated_at: new Date(Date.now() - 60 * MIN) };
        const { service, ai } = setup({ comment_summary: old }, 8);
        const status = await service.generateSummary('c1', ctx);
        expect(ai.summarizeConsultationComments).toHaveBeenCalledTimes(1);
        expect(status.summary?.comment_count).toBe(8);
    });

    it('refuses regeneration inside the cooldown even when the count changed', async () => {
        const recent = { summary: 'Recent', key_points: [], comment_count: 5, model: 'm', generated_at: new Date(Date.now() - 1 * MIN) };
        const { service, ai } = setup({ comment_summary: recent }, 8);
        expect(await reasonOf(service.generateSummary('c1', ctx))).toBe('COOLDOWN');
        expect(ai.summarizeConsultationComments).not.toHaveBeenCalled();
    });

    it('refuses while another generation holds the lock', async () => {
        const { service, ai } = setup({ summary_lock_until: new Date(Date.now() + 2 * MIN) }, 5);
        expect(await reasonOf(service.generateSummary('c1', ctx))).toBe('IN_PROGRESS');
        expect(ai.summarizeConsultationComments).not.toHaveBeenCalled();
    });

    it('lets two simultaneous requests through the lock only once', async () => {
        const { service, ai } = setup({}, 5);
        const results = await Promise.all([reasonOf(service.generateSummary('c1', ctx)), reasonOf(service.generateSummary('c1', ctx))]);
        expect(ai.summarizeConsultationComments).toHaveBeenCalledTimes(1);
        expect(results.filter((r) => r === null)).toHaveLength(1);
    });

    it('releases the lock and stores nothing when the AI call fails', async () => {
        const { service, ai, prisma, row } = setup({}, 5);
        ai.summarizeConsultationComments.mockRejectedValueOnce(new Error('boom'));
        await expect(service.generateSummary('c1', ctx)).rejects.toThrow('boom');
        expect(prisma.consultationCommentSummary.upsert).not.toHaveBeenCalled();
        expect(row.summary_lock_until).toBeNull();
    });

    it('keeps summaries per language: an up-to-date English summary does not block a Greek one', async () => {
        const english = { language: 'en', summary: 'Overview', key_points: [], comment_count: 5, model: 'm', generated_at: new Date(Date.now() - 60 * MIN) };
        const { service, ai, prisma } = setup({ other_summaries: [english] }, 5);
        expect(await reasonOf(service.generateSummary('c1', ctx, 'en' as any))).toBe('UP_TO_DATE');
        const status = await service.generateSummary('c1', ctx, 'el' as any);
        expect(ai.summarizeConsultationComments).toHaveBeenCalledTimes(1);
        expect(ai.summarizeConsultationComments.mock.calls[0][1].language).toBe('el');
        expect(prisma.consultationCommentSummary.upsert.mock.calls[0][0].create.language).toBe('el');
        expect(status.language).toBe('el');
    });

    it("defaults to the user's language when none is picked", async () => {
        const { service, ai } = setup({}, 5);
        await service.generateSummary('c1', ctx);
        expect(ai.resolveLanguage).toHaveBeenCalledWith('user-1', undefined);
        expect(ai.summarizeConsultationComments.mock.calls[0][1].language).toBe('el');
    });

    it('does not decide on a stale count when the portal is unreachable', async () => {
        const { service, adapter, ai } = setup({}, 5);
        adapter.getComments.mockRejectedValueOnce(new Error('portal down'));
        await expect(service.generateSummary('c1', ctx)).rejects.toBeInstanceOf(ServiceUnavailableException);
        expect(ai.summarizeConsultationComments).not.toHaveBeenCalled();
    });
});

describe('ConsultationCommentsService.getSummaryStatus', () => {
    it('reports why generation is blocked without calling the AI (and without the portal when the copy is fresh)', async () => {
        const { service, adapter, ai } = setup({ comment_count: 2, comments_synced_at: new Date() });
        const status = await service.getSummaryStatus('c1');
        expect(status.can_generate).toBe(false);
        expect(status.reason).toBe('TOO_FEW_COMMENTS');
        expect(adapter.getComments).not.toHaveBeenCalled();
        expect(ai.summarizeConsultationComments).not.toHaveBeenCalled();
    });

    it('allows generation when the stored summary is out of date', async () => {
        const old = { summary: 'Old', key_points: [], comment_count: 4, model: 'm', generated_at: new Date(Date.now() - 60 * MIN) };
        const { service } = setup({ comment_count: 9, comments_synced_at: new Date(), comment_summary: old });
        const status = await service.getSummaryStatus('c1');
        expect(status.can_generate).toBe(true);
        expect(status.reason).toBeNull();
    });

    it('refreshes a stale comment count from the portal before reporting it', async () => {
        const { service, adapter } = setup({ comment_count: 0, comments_synced_at: null }, 5);
        const status = await service.getSummaryStatus('c1');
        expect(adapter.getComments).toHaveBeenCalledTimes(1);
        expect(status.comment_count).toBe(5);
        expect(status.can_generate).toBe(true);
    });

    it('shares one portal request between the comments list and the summary status', async () => {
        const { service, adapter } = setup({ comment_count: 0, comments_synced_at: null }, 5);
        const [list, status] = await Promise.all([service.list('c1', 1, 10), service.getSummaryStatus('c1')]);
        expect(adapter.getComments).toHaveBeenCalledTimes(1);
        expect(list.pagination.total).toBe(5);
        expect(status.comment_count).toBe(5);
    });
});

describe('ConsultationCommentsService.syncDueConsultations (scheduled refresh)', () => {
    const due = (row: Row) => ({ id: row.id, status: row.status, source_code: row.source_code, source_record_id: row.source_record_id, comments_synced_at: row.comments_synced_at, comment_count: row.comment_count });

    it('re-syncs due consultations and reports how many comments were added', async () => {
        const { service, prisma, adapter, row } = setup({ comment_count: 2, comments_synced_at: new Date(Date.now() - 60 * MIN) }, 5);
        prisma.consultation.findMany.mockResolvedValueOnce([due(row)]).mockResolvedValueOnce([]);
        const result = await service.syncDueConsultations();
        expect(adapter.getComments).toHaveBeenCalledTimes(1);
        expect(result).toEqual({ checked: 1, synced: 1, failed: 0, comments_added: 3 });
    });

    it('does one final sync for a recently closed consultation, ignoring the freshness window', async () => {
        const closed = setup({ status: ConsultationStatus.CLOSED, comment_count: 4, comments_synced_at: new Date(Date.now() - 2 * MIN) }, 6);
        closed.prisma.consultation.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([due(closed.row)]);
        const result = await closed.service.syncDueConsultations();
        // Synced only 2 minutes ago, yet it is fetched because the deadline has passed since (maxAge 0 for the final sync).
        expect(closed.adapter.getComments).toHaveBeenCalledTimes(1);
        expect(result.comments_added).toBe(2);
    });

    it('queries closed consultations by comparing the last sync against the deadline column', async () => {
        const { service, prisma } = setup();
        await service.syncDueConsultations();
        const closedWhere = prisma.consultation.findMany.mock.calls[1][0].where;
        expect(closedWhere.status).toBe(ConsultationStatus.CLOSED);
        expect(closedWhere.OR).toEqual([{ comments_synced_at: null }, { comments_synced_at: { lt: 'comment_deadline-field-ref' } }]);
    });

    it('counts a failing consultation and carries on with the rest', async () => {
        const a = setup({ comments_synced_at: null }, 5);
        a.adapter.getComments.mockRejectedValueOnce(new Error('portal 500'));
        a.prisma.consultation.findMany.mockResolvedValueOnce([due(a.row)]).mockResolvedValueOnce([]);
        const result = await a.service.syncDueConsultations();
        expect(result).toEqual({ checked: 1, synced: 0, failed: 1, comments_added: 0 });
    });
});
