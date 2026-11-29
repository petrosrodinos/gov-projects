import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { BackfillDayStatus, BackfillStatus, Prisma, ProcurementStage } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { RedisService } from '@/core/databases/redis/redis.service';
import { Queues, SyncJobNames } from '@/core/queues/queues.constants';
import { KimdisAdapter } from '@/integrations/procurement/adapters/kimdis/kimdis.adapter';
import { SourceUnavailableError } from '@/integrations/procurement/http/source-http.client';
import { KimdisDatasets, SourceCodes } from '@/integrations/procurement/interfaces/procurement-source.interface';
import { paginate, skipTake } from '@/shared/utils/pagination/pagination.utils';
import { PersistenceService } from './persistence.service';

const DAY_MS = 86_400_000;
const SLICE_MAX_MS = 4 * 60_000;
const RUN_LOCK_TTL_SECONDS = 15 * 60;
const SOURCE_LOCK_TTL_SECONDS = 10 * 60;
const BUSY_RETRY_MS = 60_000;
const STALLED_AFTER_MS = 20 * 60_000;
const MAX_CONSECUTIVE_FAILED_DAYS = 5;
const DAY_MAX_PAGES = 2_000;
const RELINK_BATCH = 500;
const MIN_PLAUSIBLE_DATE = new Date('2000-01-01');

/** Datasets a run can import, in execution order (tenders first so later awards/contracts can link to them). */
export const BACKFILL_DATASETS = [KimdisDatasets.NOTICE, KimdisDatasets.REQUEST, KimdisDatasets.AUCTION, KimdisDatasets.CONTRACT, KimdisDatasets.PAYMENT] as const;
export const RELINK_PHASE = 'relink';

export interface BackfillConfig {
    name?: string | null;
    date_from: string;
    date_to: string;
    datasets: string[];
    newest_first: boolean;
    requests_per_minute: number;
    slice_pages: number;
    max_day_attempts: number;
    relink_when_done: boolean;
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
const daysBetween = (from: Date, to: Date) => Math.round((to.getTime() - from.getTime()) / DAY_MS) + 1;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface LedgerEntry {
    status: BackfillDayStatus;
    attempts: number;
}

interface DayOutcome {
    failed: boolean;
    circuitOpen: boolean;
    requests: number;
}

/** What each dataset maps to in the canonical model, for coverage monitoring. */
const COVERAGE = [
    { dataset: KimdisDatasets.NOTICE, label: 'Tenders (notices)', model: 'opportunity', field: 'published_at', table: 'opportunities', sqlWhere: `stage::text = 'TENDER'`, where: { stage: ProcurementStage.TENDER } },
    { dataset: KimdisDatasets.REQUEST, label: 'Requests', model: 'opportunity', field: 'published_at', table: 'opportunities', sqlWhere: `stage::text = 'REQUEST'`, where: { stage: ProcurementStage.REQUEST } },
    { dataset: KimdisDatasets.AUCTION, label: 'Awards', model: 'award', field: 'award_date', table: 'awards', sqlWhere: 'true', where: {} },
    { dataset: KimdisDatasets.CONTRACT, label: 'Contracts', model: 'contract', field: 'signed_date', table: 'contracts', sqlWhere: 'true', where: {} },
    { dataset: KimdisDatasets.PAYMENT, label: 'Payments', model: 'payment', field: 'payment_date', table: 'payments', sqlWhere: 'true', where: {} },
    { dataset: 'deliberation', label: 'Consultations', model: 'consultation', field: 'published_at', table: 'consultations', sqlWhere: 'true', where: {} },
] as const;

/**
 * Manually started, durable historical imports. A run is executed as short slices on the sync queue
 * (each slice = a few days of one dataset), so it survives restarts and deploys, can be paused,
 * edited and resumed between slices, and lets the scheduled incremental sync interleave. Progress is
 * tracked per dataset and per day; failed days are kept and can be retried. It never touches the
 * incremental sync checkpoints and emits no notifications or matching jobs.
 */
@Injectable()
export class BackfillService {
    private readonly logger = new Logger(BackfillService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly redis: RedisService,
        private readonly config: ConfigService,
        private readonly persistence: PersistenceService,
        private readonly kimdis: KimdisAdapter,
        @InjectQueue(Queues.SYNC) private readonly syncQueue: Queue,
    ) {}

    // ── Admin operations ────────────────────────────────────────────────────

    async create(actorId: string, sourceCode: string, cfg: BackfillConfig) {
        if (sourceCode !== SourceCodes.KIMDIS) throw new BadRequestException('Date-range backfill is only supported for KIMDIS');
        const source = await this.prisma.procurementSource.findUnique({ where: { code: sourceCode } });
        if (!source) throw new NotFoundException('Source not found');
        const datasets = this.orderDatasets(cfg.datasets);
        const total = daysBetween(new Date(cfg.date_from), new Date(cfg.date_to));

        return this.prisma.backfillRun.create({
            data: {
                source_id: source.id,
                name: cfg.name ?? null,
                date_from: new Date(cfg.date_from),
                date_to: new Date(cfg.date_to),
                datasets,
                newest_first: cfg.newest_first,
                requests_per_minute: cfg.requests_per_minute,
                slice_pages: cfg.slice_pages,
                max_day_attempts: cfg.max_day_attempts,
                relink_when_done: cfg.relink_when_done,
                created_by: actorId,
                dataset_state: { create: this.datasetRows(datasets, cfg.relink_when_done, total) },
            },
            include: { dataset_state: { orderBy: { position: 'asc' } } },
        });
    }

    /** Edits configuration of a run that is not currently executing (PENDING or PAUSED). */
    async update(id: string, patch: Partial<BackfillConfig>) {
        const run = await this.getOrThrow(id);
        if (run.status !== BackfillStatus.PENDING && run.status !== BackfillStatus.PAUSED) throw new ConflictException('Pause the run before changing its configuration');

        const from = patch.date_from ? new Date(patch.date_from) : run.date_from;
        const to = patch.date_to ? new Date(patch.date_to) : run.date_to;
        if (from > to) throw new BadRequestException('Start date must be on or before the end date');
        const datasets = patch.datasets ? this.orderDatasets(patch.datasets) : run.datasets;
        const relink = patch.relink_when_done ?? run.relink_when_done;
        const rangeChanged = from.getTime() !== run.date_from.getTime() || to.getTime() !== run.date_to.getTime();
        const structureChanged = rangeChanged || !!patch.datasets || patch.relink_when_done !== undefined;

        await this.prisma.$transaction(async (tx) => {
            await tx.backfillRun.update({
                where: { id },
                data: {
                    ...(patch.name !== undefined && { name: patch.name }),
                    date_from: from,
                    date_to: to,
                    datasets,
                    ...(patch.newest_first !== undefined && { newest_first: patch.newest_first }),
                    ...(patch.requests_per_minute !== undefined && { requests_per_minute: patch.requests_per_minute }),
                    ...(patch.slice_pages !== undefined && { slice_pages: patch.slice_pages }),
                    ...(patch.max_day_attempts !== undefined && { max_day_attempts: patch.max_day_attempts }),
                    relink_when_done: relink,
                    ...(run.status === BackfillStatus.PAUSED && { error: null }),
                },
            });
            if (!structureChanged) return;

            const existing = await tx.backfillDataset.findMany({ where: { run_id: id } });
            const wanted = this.datasetRows(datasets, relink, daysBetween(from, to));
            const wantedNames = new Set(wanted.map((w) => w.dataset));
            const removed = existing.filter((e) => !wantedNames.has(e.dataset));
            if (removed.length) {
                await tx.backfillDataset.deleteMany({ where: { id: { in: removed.map((r) => r.id) } } });
                await tx.backfillDay.deleteMany({ where: { run_id: id, dataset: { in: removed.map((r) => r.dataset) } } });
            }
            for (const row of wanted) {
                const current = existing.find((e) => e.dataset === row.dataset);
                if (!current) await tx.backfillDataset.create({ data: { run_id: id, ...row } });
                else await tx.backfillDataset.update({ where: { id: current.id }, data: { position: row.position, total_days: row.total_days } });
            }
        });
        await this.recount(id, structureChanged);
        return this.detail(id);
    }

    async start(id: string) {
        const run = await this.getOrThrow(id);
        const startable: BackfillStatus[] = [BackfillStatus.PENDING, BackfillStatus.PAUSED, BackfillStatus.FAILED];
        if (!startable.includes(run.status)) throw new ConflictException(`A ${run.status.toLowerCase()} run cannot be started`);
        const other = await this.prisma.backfillRun.findFirst({ where: { source_id: run.source_id, status: BackfillStatus.RUNNING, id: { not: id } }, select: { id: true, name: true } });
        if (other) throw new ConflictException(`Another backfill is already running for this source${other.name ? ` (${other.name})` : ''}. Pause it first.`);

        await this.prisma.backfillRun.update({ where: { id }, data: { status: BackfillStatus.RUNNING, started_at: run.started_at ?? new Date(), paused_at: null, finished_at: null, error: null, last_activity_at: new Date() } });
        await this.enqueueSlice(id);
        return this.detail(id);
    }

    async pause(id: string) {
        const run = await this.getOrThrow(id);
        if (run.status !== BackfillStatus.RUNNING) throw new ConflictException('Only a running backfill can be paused');
        await this.prisma.backfillRun.update({ where: { id }, data: { status: BackfillStatus.PAUSED, paused_at: new Date() } });
        return this.detail(id);
    }

    async cancel(id: string) {
        const run = await this.getOrThrow(id);
        if (run.status === BackfillStatus.COMPLETED || run.status === BackfillStatus.CANCELLED) throw new ConflictException(`This backfill is already ${run.status.toLowerCase()}`);
        await this.prisma.backfillRun.update({ where: { id }, data: { status: BackfillStatus.CANCELLED, finished_at: new Date() } });
        return this.detail(id);
    }

    /** Forgets failed days so they are fetched again; leaves a finished run paused, ready to resume. */
    async retryFailed(id: string, dataset?: string) {
        const run = await this.getOrThrow(id);
        if (run.status === BackfillStatus.CANCELLED) throw new ConflictException('A cancelled backfill cannot be retried');
        await this.prisma.backfillDay.deleteMany({ where: { run_id: id, status: BackfillDayStatus.FAILED, ...(dataset && { dataset }) } });
        await this.recount(id, false);
        if (run.status === BackfillStatus.COMPLETED || run.status === BackfillStatus.FAILED) {
            await this.prisma.backfillRun.update({ where: { id }, data: { status: BackfillStatus.PAUSED, paused_at: new Date(), finished_at: null, error: null } });
        }
        return this.detail(id);
    }

    async remove(id: string) {
        const run = await this.getOrThrow(id);
        if (run.status === BackfillStatus.RUNNING) throw new ConflictException('Pause or cancel the run before deleting it');
        await this.prisma.backfillRun.delete({ where: { id } });
        return { success: true };
    }

    // ── Queries ─────────────────────────────────────────────────────────────

    async list(page: number, limit: number) {
        const [items, total] = await Promise.all([
            this.prisma.backfillRun.findMany({ orderBy: { created_at: 'desc' }, ...skipTake(page, limit), include: { source: { select: { code: true, name: true } }, dataset_state: { orderBy: { position: 'asc' } } } }),
            this.prisma.backfillRun.count(),
        ]);
        return paginate(items, total, page, limit);
    }

    async detail(id: string) {
        const run = await this.prisma.backfillRun.findUnique({ where: { id }, include: { source: { select: { code: true, name: true } }, dataset_state: { orderBy: { position: 'asc' } } } });
        if (!run) throw new NotFoundException('Backfill not found');
        const failed_days = await this.prisma.backfillDay.count({ where: { run_id: id, status: BackfillDayStatus.FAILED } });
        return { ...run, failed_days, platform_requests_per_minute: this.platformLimit() };
    }

    async days(id: string, q: { dataset?: string; status?: BackfillDayStatus; page: number; limit: number }) {
        const where: Prisma.BackfillDayWhereInput = { run_id: id, ...(q.dataset && { dataset: q.dataset }), ...(q.status && { status: q.status }) };
        const [items, total] = await Promise.all([this.prisma.backfillDay.findMany({ where, orderBy: [{ day: 'desc' }, { dataset: 'asc' }], ...skipTake(q.page, q.limit) }), this.prisma.backfillDay.count({ where })]);
        return paginate(items, total, q.page, q.limit);
    }

    /** Per-dataset stored volume, date span and the incremental checkpoint, for monitoring gaps. */
    async coverage() {
        const source = await this.prisma.procurementSource.findUnique({ where: { code: SourceCodes.KIMDIS }, select: { id: true } });
        const checkpoints = source ? await this.prisma.syncCheckpoint.findMany({ where: { source_id: source.id } }) : [];
        const consultationsSource = await this.prisma.procurementSource.findUnique({ where: { code: SourceCodes.CONSULTATIONS }, select: { id: true } });
        const consultationCheckpoints = consultationsSource ? await this.prisma.syncCheckpoint.findMany({ where: { source_id: consultationsSource.id } }) : [];
        const since = new Date(Date.now() - 30 * DAY_MS);

        const datasets = await Promise.all(
            COVERAGE.map(async (c) => {
                const model = this.prisma[c.model] as any;
                const base = c.where as object;
                const [total, span, recent] = await Promise.all([
                    model.count({ where: base }),
                    model.aggregate({ where: { ...base, [c.field]: { gte: MIN_PLAUSIBLE_DATE } }, _min: { [c.field]: true }, _max: { [c.field]: true } }),
                    model.count({ where: { ...base, [c.field]: { gte: since } } }),
                ]);
                const checkpoint = [...checkpoints, ...consultationCheckpoints].find((cp) => cp.dataset === c.dataset);
                return {
                    dataset: c.dataset,
                    label: c.label,
                    total: total as number,
                    oldest: (span._min[c.field] as Date | null) ?? null,
                    newest: (span._max[c.field] as Date | null) ?? null,
                    last_30_days: recent as number,
                    checkpoint: checkpoint ? { cursor: checkpoint.source_cursor, last_source_date: checkpoint.last_source_date, last_successful_sync: checkpoint.last_successful_sync, updated_at: checkpoint.updated_at } : null,
                };
            }),
        );
        const unlinked = await this.persistence.countUnlinked();
        return { datasets, unlinked_awards_and_contracts: unlinked, platform_requests_per_minute: this.platformLimit(), generated_at: new Date() };
    }

    /** Records per month for one dataset, to spot gaps visually. */
    async monthly(dataset: string, months: number) {
        const c = COVERAGE.find((x) => x.dataset === dataset);
        if (!c) throw new BadRequestException('Unknown dataset');
        const since = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() - (months - 1), 1));
        // table/column come from the constant COVERAGE map, never from user input.
        const rows = await this.prisma.$queryRawUnsafe<{ month: string; count: number }[]>(
            `select to_char(date_trunc('month', ${c.field}), 'YYYY-MM') as month, count(*)::int as count from ${c.table} where ${c.field} >= $1 and ${c.sqlWhere} group by 1 order by 1`,
            since,
        );
        const byMonth = new Map(rows.map((r) => [r.month, r.count]));
        const out: { month: string; count: number }[] = [];
        for (let i = 0; i < months; i++) {
            const d = new Date(Date.UTC(since.getUTCFullYear(), since.getUTCMonth() + i, 1));
            const key = d.toISOString().slice(0, 7);
            out.push({ month: key, count: byMonth.get(key) ?? 0 });
        }
        return { dataset, label: c.label, months: out };
    }

    // ── Execution ───────────────────────────────────────────────────────────

    /** Queue entry point: runs one slice, then schedules the next until the run is finished, paused or cancelled. */
    async runSlice(runId: string): Promise<void> {
        const head = await this.prisma.backfillRun.findUnique({ where: { id: runId }, select: { status: true, source: { select: { code: true } } } });
        if (!head || head.status !== BackfillStatus.RUNNING) return;

        const releaseRun = await this.redis.acquireLock(`backfill:${runId}`, RUN_LOCK_TTL_SECONDS);
        if (!releaseRun) return; // another slice of this run is active and will schedule the next one

        let next: 'now' | 'later' | null = null;
        try {
            const releaseSource = await this.redis.acquireLock(`sync:${head.source.code}`, SOURCE_LOCK_TTL_SECONDS);
            if (!releaseSource) {
                await this.touch(runId);
                next = 'later';
            } else {
                try {
                    next = (await this.processSlice(runId)) ? 'now' : null;
                } finally {
                    await releaseSource();
                }
            }
        } catch (error) {
            this.logger.error(`Backfill ${runId} slice failed: ${error.message}`);
            await this.prisma.backfillRun.update({ where: { id: runId }, data: { status: BackfillStatus.FAILED, error: String(error.message).slice(0, 1000), finished_at: new Date() } }).catch(() => undefined);
        } finally {
            await releaseRun();
        }
        if (next) await this.enqueueSlice(runId, next === 'later' ? BUSY_RETRY_MS : 0);
    }

    /** Re-queues runs that claim to be running but have shown no activity (e.g. the worker died mid-slice). */
    async recoverStalled(): Promise<{ recovered: number }> {
        const cutoff = new Date(Date.now() - STALLED_AFTER_MS);
        const stalled = await this.prisma.backfillRun.findMany({
            where: { status: BackfillStatus.RUNNING, OR: [{ last_activity_at: { lt: cutoff } }, { last_activity_at: null, started_at: { lt: cutoff } }] },
            select: { id: true },
        });
        for (const run of stalled) {
            this.logger.warn(`Backfill ${run.id} looks stalled; re-queueing`);
            await this.touch(run.id);
            await this.enqueueSlice(run.id);
        }
        return { recovered: stalled.length };
    }

    /** @returns true when more work remains and another slice should be queued. */
    private async processSlice(runId: string): Promise<boolean> {
        const started = Date.now();
        const pacer = { last: 0 };
        const ledgers = new Map<string, Map<string, LedgerEntry>>();
        let units = 0;
        let consecutiveFailures = 0;

        for (;;) {
            const run = await this.prisma.backfillRun.findUnique({ where: { id: runId }, include: { dataset_state: { orderBy: { position: 'asc' } } } });
            if (!run || run.status !== BackfillStatus.RUNNING) return false;

            const ds = run.dataset_state.find((d) => d.status !== BackfillStatus.COMPLETED);
            if (!ds) {
                await this.finishRun(run.id);
                return false;
            }
            if (units >= run.slice_pages || Date.now() - started > SLICE_MAX_MS) return true;

            if (ds.dataset === RELINK_PHASE) {
                await this.relinkStep(run.id, ds);
                units += 1;
                continue;
            }

            const ledger = await this.ledgerFor(ledgers, run.id, ds.dataset);
            const day = this.nextDay(run, ledger);
            if (!day) {
                await this.prisma.backfillDataset.update({ where: { id: ds.id }, data: { status: BackfillStatus.COMPLETED, finished_at: new Date(), current_day: null } });
                continue;
            }

            const outcome = await this.processDay(run, ds, day, ledger, pacer);
            units += Math.max(1, outcome.requests);
            if (!outcome.failed) {
                consecutiveFailures = 0;
                continue;
            }
            consecutiveFailures++;
            if (outcome.circuitOpen || consecutiveFailures >= MAX_CONSECUTIVE_FAILED_DAYS) {
                const reason = outcome.circuitOpen ? 'The source circuit breaker is open' : `${consecutiveFailures} consecutive days failed`;
                await this.prisma.backfillRun.update({ where: { id: run.id }, data: { status: BackfillStatus.PAUSED, paused_at: new Date(), error: `Paused automatically: ${reason}. Resume when the source is healthy.` } });
                return false;
            }
        }
    }

    private async processDay(
        run: { id: string; source_id: string; requests_per_minute: number },
        ds: { id: string; dataset: string },
        day: Date,
        ledger: Map<string, LedgerEntry>,
        pacer: { last: number },
    ): Promise<DayOutcome> {
        const key = iso(day);
        const totals = { fetched: 0, created: 0, updated: 0, skipped: 0, failed: 0, requests: 0 };
        let error: string | null = null;
        let circuitOpen = false;

        await this.prisma.backfillDataset.update({ where: { id: ds.id }, data: { status: BackfillStatus.RUNNING, current_day: day, started_at: undefined } });
        await this.prisma.backfillDataset.updateMany({ where: { id: ds.id, started_at: null }, data: { started_at: new Date() } });

        try {
            const cursor = { lastSuccessfulSync: null, lastSourceDate: null, lastPage: null, sourceCursor: { day: key, page: 0 } };
            for await (const batch of this.kimdis.getUpdates(ds.dataset, cursor, { backfillDays: 0, maxPages: DAY_MAX_PAGES, dateTo: day })) {
                const result = await this.persistence.persistBatch(run.source_id, SourceCodes.KIMDIS, batch.records);
                totals.requests++;
                totals.fetched += batch.fetched;
                totals.created += result.created;
                totals.updated += result.updated;
                totals.skipped += result.skipped + (batch.fetched - batch.records.length);
                totals.failed += result.failed;
                // Count each request into the run as it happens so the admin sees live movement.
                await this.prisma.backfillRun.update({ where: { id: run.id }, data: { last_activity_at: new Date() } });
                await this.pace(pacer, run.requests_per_minute);
            }
        } catch (e) {
            error = String(e?.message ?? e).slice(0, 500);
            circuitOpen = e instanceof SourceUnavailableError && /Circuit open/i.test(e.message);
        }

        // A day interrupted by an open circuit is not a data failure: leave it pending.
        if (circuitOpen) {
            await this.addCounters(run.id, ds.id, totals, { done: 0, failed: 0 }, error);
            return { failed: true, circuitOpen: true, requests: totals.requests };
        }

        const previous = ledger.get(key);
        const status = error ? BackfillDayStatus.FAILED : BackfillDayStatus.DONE;
        await this.prisma.backfillDay.upsert({
            where: { run_id_dataset_day: { run_id: run.id, dataset: ds.dataset, day } },
            create: { run_id: run.id, dataset: ds.dataset, day, status, records_fetched: totals.fetched, requests_made: totals.requests, error },
            update: { status, records_fetched: totals.fetched, requests_made: totals.requests, attempts: { increment: 1 }, error },
        });
        ledger.set(key, { status, attempts: (previous?.attempts ?? 0) + 1 });

        const delta = status === BackfillDayStatus.DONE ? { done: 1, failed: previous?.status === BackfillDayStatus.FAILED ? -1 : 0 } : { done: 0, failed: previous?.status === BackfillDayStatus.FAILED ? 0 : 1 };
        await this.addCounters(run.id, ds.id, totals, delta, error);
        return { failed: !!error, circuitOpen: false, requests: totals.requests };
    }

    private async addCounters(runId: string, datasetId: string, t: { fetched: number; created: number; updated: number; skipped: number; failed: number; requests: number }, days: { done: number; failed: number }, error: string | null) {
        await this.prisma.$transaction([
            this.prisma.backfillDataset.update({
                where: { id: datasetId },
                data: {
                    days_done: { increment: days.done },
                    days_failed: { increment: days.failed },
                    records_fetched: { increment: t.fetched },
                    records_created: { increment: t.created },
                    records_updated: { increment: t.updated },
                    records_skipped: { increment: t.skipped },
                    records_failed: { increment: t.failed },
                    requests_made: { increment: t.requests },
                    ...(error && { last_error: error }),
                },
            }),
            this.prisma.backfillRun.update({
                where: { id: runId },
                data: {
                    records_fetched: { increment: t.fetched },
                    records_created: { increment: t.created },
                    records_updated: { increment: t.updated },
                    records_skipped: { increment: t.skipped },
                    records_failed: { increment: t.failed },
                    requests_made: { increment: t.requests },
                    last_activity_at: new Date(),
                },
            }),
        ]);
    }

    private async relinkStep(runId: string, ds: { id: string; cursor: Prisma.JsonValue; status: BackfillStatus }) {
        let cursor = ds.cursor as { kind: 'award' | 'contract'; after: string | null } | null;
        if (!cursor) {
            const total = await this.persistence.countUnlinked();
            cursor = { kind: 'award', after: null };
            await this.prisma.backfillDataset.update({ where: { id: ds.id }, data: { status: BackfillStatus.RUNNING, started_at: new Date(), total_days: total, cursor } });
        }
        const result = await this.persistence.relinkBatch(cursor.kind, cursor.after, RELINK_BATCH);
        let finished = false;
        if (result.scanned < RELINK_BATCH) {
            if (cursor.kind === 'award') cursor = { kind: 'contract', after: null };
            else finished = true;
        } else {
            cursor = { kind: cursor.kind, after: result.lastId };
        }
        await this.prisma.backfillDataset.update({
            where: { id: ds.id },
            data: { cursor, days_done: { increment: result.scanned }, records_updated: { increment: result.linked }, ...(finished && { status: BackfillStatus.COMPLETED, finished_at: new Date() }) },
        });
        await this.touch(runId);
    }

    private async finishRun(runId: string) {
        const failed = await this.prisma.backfillDay.count({ where: { run_id: runId, status: BackfillDayStatus.FAILED } });
        await this.prisma.backfillRun.update({
            where: { id: runId },
            data: { status: BackfillStatus.COMPLETED, finished_at: new Date(), last_activity_at: new Date(), error: failed ? `${failed} day(s) failed after retries. Review them and retry.` : null },
        });
    }

    // ── Helpers ─────────────────────────────────────────────────────────────

    private async ledgerFor(cache: Map<string, Map<string, LedgerEntry>>, runId: string, dataset: string) {
        let ledger = cache.get(dataset);
        if (!ledger) {
            const rows = await this.prisma.backfillDay.findMany({ where: { run_id: runId, dataset }, select: { day: true, status: true, attempts: true } });
            ledger = new Map(rows.map((r) => [iso(r.day), { status: r.status, attempts: r.attempts }]));
            cache.set(dataset, ledger);
        }
        return ledger;
    }

    /** Untried days first (in the configured order), then failed days that still have attempts left. */
    private nextDay(run: { date_from: Date; date_to: Date; newest_first: boolean; max_day_attempts: number }, ledger: Map<string, LedgerEntry>): Date | null {
        const total = daysBetween(run.date_from, run.date_to);
        let retry: Date | null = null;
        for (let i = 0; i < total; i++) {
            const day = new Date((run.newest_first ? run.date_to.getTime() - i * DAY_MS : run.date_from.getTime() + i * DAY_MS));
            const entry = ledger.get(iso(day));
            if (!entry) return day;
            if (entry.status === BackfillDayStatus.FAILED && entry.attempts < run.max_day_attempts && !retry) retry = day;
        }
        return retry;
    }

    /** Keeps progress counters consistent with the ledger after the range or datasets change, or failed days are cleared. */
    private async recount(runId: string, resetRelink: boolean) {
        const run = await this.getOrThrow(runId);
        const rows = await this.prisma.backfillDataset.findMany({ where: { run_id: runId } });
        const total = daysBetween(run.date_from, run.date_to);
        for (const row of rows) {
            if (row.dataset === RELINK_PHASE) {
                if (resetRelink) await this.prisma.backfillDataset.update({ where: { id: row.id }, data: { status: BackfillStatus.PENDING, cursor: Prisma.DbNull, total_days: 0, days_done: 0, finished_at: null } });
                continue;
            }
            const range = { gte: run.date_from, lte: run.date_to };
            const [done, failed] = await Promise.all([
                this.prisma.backfillDay.count({ where: { run_id: runId, dataset: row.dataset, day: range, status: BackfillDayStatus.DONE } }),
                this.prisma.backfillDay.count({ where: { run_id: runId, dataset: row.dataset, day: range, status: BackfillDayStatus.FAILED } }),
            ]);
            const hasWork = done < total;
            await this.prisma.backfillDataset.update({
                where: { id: row.id },
                data: { total_days: total, days_done: done, days_failed: failed, ...(hasWork && row.status === BackfillStatus.COMPLETED && { status: BackfillStatus.PENDING, finished_at: null }) },
            });
        }
        // Finished runs that regained work must resume through the relink phase again.
        if (resetRelink || rows.some((r) => r.dataset !== RELINK_PHASE)) {
            const relink = rows.find((r) => r.dataset === RELINK_PHASE);
            const pending = await this.prisma.backfillDataset.count({ where: { run_id: runId, dataset: { not: RELINK_PHASE }, status: { not: BackfillStatus.COMPLETED } } });
            if (relink && pending > 0 && relink.status === BackfillStatus.COMPLETED) {
                await this.prisma.backfillDataset.update({ where: { id: relink.id }, data: { status: BackfillStatus.PENDING, cursor: Prisma.DbNull, total_days: 0, days_done: 0, finished_at: null } });
            }
        }
    }

    private datasetRows(datasets: string[], relink: boolean, totalDays: number) {
        const rows: { dataset: string; position: number; total_days: number }[] = datasets.map((dataset, position) => ({ dataset, position, total_days: totalDays }));
        if (relink && datasets.length) rows.push({ dataset: RELINK_PHASE, position: 99, total_days: 0 });
        return rows;
    }

    private orderDatasets(datasets: string[]) {
        const allowed = new Set<string>(BACKFILL_DATASETS);
        const unknown = datasets.filter((d) => !allowed.has(d));
        if (unknown.length) throw new BadRequestException(`Unknown dataset: ${unknown.join(', ')}`);
        return BACKFILL_DATASETS.filter((d) => datasets.includes(d)) as string[];
    }

    private platformLimit() {
        return Number(this.config.get('SOURCE_MAX_REQUESTS_PER_MINUTE') ?? 40);
    }

    private async pace(pacer: { last: number }, requestsPerMinute: number) {
        const interval = 60_000 / Math.max(1, requestsPerMinute);
        const wait = pacer.last + interval - Date.now();
        if (wait > 0) await sleep(wait);
        pacer.last = Date.now();
    }

    private async touch(runId: string) {
        await this.prisma.backfillRun.update({ where: { id: runId }, data: { last_activity_at: new Date() } }).catch(() => undefined);
    }

    private async enqueueSlice(runId: string, delayMs = 0) {
        await this.syncQueue.add(SyncJobNames.BACKFILL_SLICE, { runId }, { jobId: `backfill-${runId}-${Date.now()}`, delay: delayMs });
    }

    private async getOrThrow(id: string) {
        const run = await this.prisma.backfillRun.findUnique({ where: { id } });
        if (!run) throw new NotFoundException('Backfill not found');
        return run;
    }
}
