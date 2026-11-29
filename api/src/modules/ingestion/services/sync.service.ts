import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Prisma, ProcurementStatus, SyncStatus } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { RedisService } from '@/core/databases/redis/redis.service';
import { MatchingJobNames, NotificationJobNames, Queues, SyncJobNames } from '@/core/queues/queues.constants';
import { KimdisAdapter } from '@/integrations/procurement/adapters/kimdis/kimdis.adapter';
import { ConsultationsAdapter } from '@/integrations/procurement/adapters/consultations/consultations.adapter';
import { SourceUnavailableError } from '@/integrations/procurement/http/source-http.client';
import { ProcurementSourceAdapter, SourceCode, SourceCodes, SyncCheckpointState } from '@/integrations/procurement/interfaces/procurement-source.interface';
import { PersistenceService } from './persistence.service';
import { SourceRegistryService } from './source-registry.service';
import { SourceHealthService } from './source-health.service';
import { EnrichmentService } from './enrichment.service';
import { CpvSyncService } from './cpv-sync.service';

export interface RunSourceOptions {
    syncJobId?: string;
    triggeredBy?: string;
    jobType?: string;
    datasets?: string[];
    /** Manual historical window (inclusive ISO days). Walks the window without touching the incremental checkpoints. */
    backfill?: BackfillWindow;
}

export interface BackfillWindow {
    dateFrom: string;
    dateTo: string;
}

interface RunTotals {
    fetched: number;
    created: number;
    updated: number;
    skipped: number;
    failed: number;
    changedOpportunityIds: Set<string>;
    statusChanges: { id: string; from: ProcurementStatus; to: ProcurementStatus }[];
    newConsultationIds: string[];
    errors: string[];
    cursorAfter: Record<string, unknown>;
}

const LOCK_TTL_SECONDS = 2 * 3600;
const MATCH_CHUNK = 200;
const BACKFILL_MAX_PAGES = 100_000;

/**
 * Orchestrates synchronization for one source: incremental, checkpointed, paginated,
 * deduplicated, with partial-failure handling (one dataset failing does not stop the
 * others; one source failing never affects other sources). Never runs in HTTP handlers.
 */
@Injectable()
export class SyncService {
    private readonly logger = new Logger(SyncService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly redis: RedisService,
        private readonly configService: ConfigService,
        private readonly registry: SourceRegistryService,
        private readonly persistence: PersistenceService,
        private readonly health: SourceHealthService,
        private readonly enrichment: EnrichmentService,
        private readonly cpvSync: CpvSyncService,
        private readonly kimdis: KimdisAdapter,
        private readonly consultations: ConsultationsAdapter,
        @InjectQueue(Queues.SYNC) private readonly syncQueue: Queue,
        @InjectQueue(Queues.MATCHING) private readonly matchingQueue: Queue,
        @InjectQueue(Queues.NOTIFICATIONS) private readonly notificationsQueue: Queue,
    ) {}

    /** Queues a sync run (used by scheduler and admin "Sync now"). */
    async enqueue(code: SourceCode, triggeredBy: string, jobType = 'INCREMENTAL', options: { datasets?: string[]; backfill?: BackfillWindow } = {}): Promise<{ sync_job_id: string }> {
        const sourceId = await this.registry.sourceId(code);
        const running = await this.prisma.syncJob.findFirst({ where: { source_id: sourceId, status: { in: [SyncStatus.QUEUED, SyncStatus.RUNNING] }, created_at: { gte: new Date(Date.now() - LOCK_TTL_SECONDS * 1000) } } });
        if (running) throw new ConflictException('A synchronization for this source is already queued or running');

        const job = await this.prisma.syncJob.create({ data: { source_id: sourceId, job_type: jobType, status: SyncStatus.QUEUED, triggered_by: triggeredBy, ...(options.backfill && { params: { backfill: { dateFrom: options.backfill.dateFrom, dateTo: options.backfill.dateTo }, datasets: options.datasets ?? null } }) } });
        const queued = await this.syncQueue.add(SyncJobNames.RUN_SOURCE, { code, syncJobId: job.id, triggeredBy, jobType, ...options }, { jobId: `sync-${job.id}` });
        await this.prisma.syncJob.update({ where: { id: job.id }, data: { queue_job_id: queued.id } });
        return { sync_job_id: job.id };
    }

    async runSource(code: SourceCode, options: RunSourceOptions = {}): Promise<void> {
        const source = await this.prisma.procurementSource.findUnique({ where: { code } });
        if (!source || !source.enabled) {
            this.logger.log(`Source ${code} disabled or missing; skipping`);
            if (options.syncJobId) await this.prisma.syncJob.update({ where: { id: options.syncJobId }, data: { status: SyncStatus.FAILED, error: 'Source disabled', finished_at: new Date() } });
            return;
        }

        const release = await this.redis.acquireLock(`sync:${code}`, LOCK_TTL_SECONDS);
        if (!release) {
            this.logger.warn(`Sync for ${code} already running; skipping`);
            if (options.syncJobId) await this.prisma.syncJob.update({ where: { id: options.syncJobId }, data: { status: SyncStatus.FAILED, error: 'Another sync is running', finished_at: new Date() } });
            return;
        }

        const started = Date.now();
        const job = options.syncJobId
            ? await this.prisma.syncJob.update({ where: { id: options.syncJobId }, data: { status: SyncStatus.RUNNING, started_at: new Date() } })
            : await this.prisma.syncJob.create({ data: { source_id: source.id, job_type: options.jobType ?? 'INCREMENTAL', status: SyncStatus.RUNNING, triggered_by: options.triggeredBy ?? 'scheduler', started_at: new Date() } });

        const totals: RunTotals = { fetched: 0, created: 0, updated: 0, skipped: 0, failed: 0, changedOpportunityIds: new Set(), statusChanges: [], newConsultationIds: [], errors: [], cursorAfter: {} };

        try {
            switch (code) {
                case SourceCodes.KIMDIS:
                    await this.runDiscovery(this.kimdis, source.id, job.id, options.datasets, totals, options.backfill);
                    break;
                case SourceCodes.CONSULTATIONS:
                    await this.runDiscovery(this.consultations, source.id, job.id, options.datasets, totals, options.backfill);
                    await this.refreshOpenConsultations(source.id, totals);
                    break;
                case SourceCodes.ESIDIS_SERVICES:
                case SourceCodes.ESIDIS_WORKS: {
                    const stats = await this.enrichment.enrich(code, 150);
                    totals.fetched += stats.fetched;
                    totals.updated += stats.updated;
                    totals.skipped += stats.skipped;
                    totals.failed += stats.failed;
                    totals.statusChanges.push(...stats.statusChanges);
                    stats.changedOpportunityIds.forEach((id) => totals.changedOpportunityIds.add(id));
                    break;
                }
                case SourceCodes.CPV: {
                    const stats = await this.cpvSync.sync();
                    totals.fetched += stats.fetched;
                    totals.created += stats.created;
                    totals.updated += stats.updated;
                    break;
                }
                default:
                    await this.health.check(code);
            }

            const status = totals.errors.length ? (totals.fetched > 0 ? SyncStatus.PARTIAL : SyncStatus.FAILED) : SyncStatus.SUCCEEDED;
            await this.finishJob(job.id, status, started, totals);
            await this.health.recordSyncOutcome(code, { success: status !== SyncStatus.FAILED, error: totals.errors.join(' | '), records: totals.created + totals.updated });
            await this.emitEvents(totals);
        } catch (error) {
            totals.errors.push(error.message);
            await this.recordError(source.id, job.id, error);
            await this.finishJob(job.id, SyncStatus.FAILED, started, totals);
            await this.health.recordSyncOutcome(code, { success: false, error: error.message });
            await this.emitEvents(totals);
            this.logger.error(`Sync ${code} failed: ${error.message}`);
        } finally {
            await release();
        }
    }

    private async runDiscovery(adapter: ProcurementSourceAdapter, sourceId: string, jobId: string, only: string[] | undefined, totals: RunTotals, backfill?: BackfillWindow) {
        const backfillDays = Number(this.configService.get('SYNC_BACKFILL_DAYS') ?? 30);
        // A manual backfill walks its whole window in one job; incremental runs stay page-budgeted.
        const maxPages = backfill ? BACKFILL_MAX_PAGES : Number(this.configService.get('SYNC_MAX_PAGES_PER_RUN') ?? 60);
        const datasets = only?.length ? adapter.datasets.filter((d) => only.includes(d)) : adapter.datasets;

        for (const dataset of datasets) {
            const checkpoint: SyncCheckpointState = backfill ? { lastSuccessfulSync: null, lastSourceDate: null, lastPage: null, sourceCursor: { day: backfill.dateFrom, page: 0 } } : await this.loadCheckpoint(sourceId, dataset);
            try {
                for await (const batch of adapter.getUpdates(dataset, checkpoint, { backfillDays, maxPages, ...(backfill && { dateTo: new Date(backfill.dateTo) }) })) {
                    const result = await this.persistence.persistBatch(sourceId, adapter.code, batch.records);
                    totals.fetched += batch.fetched;
                    totals.created += result.created;
                    totals.updated += result.updated;
                    totals.skipped += result.skipped + (batch.fetched - batch.records.length);
                    totals.failed += result.failed;
                    result.changedOpportunityIds.forEach((id) => totals.changedOpportunityIds.add(id));
                    totals.statusChanges.push(...result.statusChanges);
                    totals.newConsultationIds.push(...result.newConsultationIds);
                    if (!backfill) await this.saveCheckpoint(sourceId, dataset, batch.checkpoint);
                    totals.cursorAfter[dataset] = batch.checkpoint.sourceCursor ?? { last_source_date: batch.checkpoint.lastSourceDate ?? null };

                    // Progress visible in admin while the job runs.
                    await this.prisma.syncJob.update({
                        where: { id: jobId },
                        data: { records_fetched: totals.fetched, records_created: totals.created, records_updated: totals.updated, records_skipped: totals.skipped, records_failed: totals.failed },
                    });
                }
                if (!backfill) await this.prisma.syncCheckpoint.update({ where: { source_id_dataset: { source_id: sourceId, dataset } }, data: { last_successful_sync: new Date() } }).catch(() => undefined);
            } catch (error) {
                // Partial failure: keep the checkpoint of stored batches, continue other datasets.
                totals.errors.push(`${dataset}: ${error.message}`);
                await this.recordError(sourceId, jobId, error, dataset);
                this.logger.warn(`[${adapter.code}/${dataset}] ${error.message}`);
                if (error instanceof SourceUnavailableError && /Circuit open/.test(error.message)) break;
            }
        }
    }

    private async refreshOpenConsultations(sourceId: string, totals: RunTotals) {
        const open = await this.prisma.consultation.findMany({
            where: { source_code: SourceCodes.CONSULTATIONS, status: 'OPEN', retrieved_at: { lt: new Date(Date.now() - 12 * 3600 * 1000) } },
            select: { source_record_id: true },
            take: 60,
        });
        if (!open.length) return;
        try {
            const records = await this.consultations.refresh(open.map((o) => o.source_record_id));
            const result = await this.persistence.persistBatch(sourceId, SourceCodes.CONSULTATIONS, records);
            totals.fetched += records.length;
            totals.updated += result.updated;
            totals.skipped += result.skipped;
        } catch (error) {
            totals.errors.push(`refresh: ${error.message}`);
        }
    }

    private async emitEvents(totals: RunTotals) {
        const ids = [...totals.changedOpportunityIds];
        for (let i = 0; i < ids.length; i += MATCH_CHUNK) {
            await this.matchingQueue.add(MatchingJobNames.MATCH_OPPORTUNITIES, { opportunityIds: ids.slice(i, i + MATCH_CHUNK) });
        }
        if (totals.statusChanges.length) await this.notificationsQueue.add(NotificationJobNames.STATUS_CHANGES, { changes: totals.statusChanges });
        if (totals.newConsultationIds.length) await this.notificationsQueue.add(NotificationJobNames.NEW_CONSULTATIONS, { consultationIds: totals.newConsultationIds });
    }

    private async loadCheckpoint(sourceId: string, dataset: string): Promise<SyncCheckpointState> {
        const row = await this.prisma.syncCheckpoint.findUnique({ where: { source_id_dataset: { source_id: sourceId, dataset } } });
        return {
            lastSuccessfulSync: row?.last_successful_sync ?? null,
            lastSourceDate: row?.last_source_date ?? null,
            lastPage: row?.last_page ?? null,
            sourceCursor: (row?.source_cursor as Record<string, unknown>) ?? null,
        };
    }

    private async saveCheckpoint(sourceId: string, dataset: string, checkpoint: Partial<SyncCheckpointState>) {
        const data: Prisma.SyncCheckpointUncheckedUpdateInput = {};
        if (checkpoint.lastSourceDate !== undefined) data.last_source_date = checkpoint.lastSourceDate;
        if (checkpoint.lastPage !== undefined) data.last_page = checkpoint.lastPage;
        if (checkpoint.sourceCursor !== undefined) data.source_cursor = checkpoint.sourceCursor === null ? Prisma.DbNull : (checkpoint.sourceCursor as Prisma.InputJsonValue);
        await this.prisma.syncCheckpoint.upsert({
            where: { source_id_dataset: { source_id: sourceId, dataset } },
            create: { source_id: sourceId, dataset, ...(data as any) },
            update: data,
        });
    }

    private async finishJob(jobId: string, status: SyncStatus, started: number, totals: RunTotals) {
        await this.prisma.syncJob.update({
            where: { id: jobId },
            data: {
                status,
                finished_at: new Date(),
                duration_ms: Date.now() - started,
                records_fetched: totals.fetched,
                records_created: totals.created,
                records_updated: totals.updated,
                records_skipped: totals.skipped,
                records_failed: totals.failed,
                error: totals.errors.length ? totals.errors.join(' | ').slice(0, 4000) : null,
                cursor_after: totals.cursorAfter as Prisma.InputJsonValue,
            },
        });
    }

    private async recordError(sourceId: string, jobId: string, error: any, dataset?: string) {
        await this.prisma.integrationError
            .create({
                data: {
                    source_id: sourceId,
                    sync_job_id: jobId,
                    endpoint: error?.endpoint ?? dataset ?? null,
                    http_status: error?.status ?? null,
                    message: String(error?.message ?? error).slice(0, 2000),
                    details: { name: error?.name, dataset: dataset ?? null },
                },
            })
            .catch(() => undefined);
    }
}
