import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { InjectQueue } from '@nestjs/bullmq';
import { Job, Queue } from 'bullmq';
import { NotificationJobNames, Queues, SyncJobNames } from '@/core/queues/queues.constants';
import { BackfillService } from '@/modules/ingestion/services/backfill.service';
import { SyncService } from '@/modules/ingestion/services/sync.service';
import { SourceHealthService } from '@/modules/ingestion/services/source-health.service';
import { StatusRefreshService } from '@/modules/ingestion/services/status-refresh.service';
import { ConsultationCommentsService } from '@/modules/market/services/consultation-comments.service';
import { SourceCode } from '@/integrations/procurement/interfaces/procurement-source.interface';

/** Runs source synchronization, health checks and lifecycle status refresh. */
@Processor(Queues.SYNC, { concurrency: 2, lockDuration: 10 * 60_000 })
export class SyncProcessor extends WorkerHost {
    private readonly logger = new Logger(SyncProcessor.name);

    constructor(
        private readonly sync: SyncService,
        private readonly backfill: BackfillService,
        private readonly health: SourceHealthService,
        private readonly statusRefresh: StatusRefreshService,
        private readonly consultationComments: ConsultationCommentsService,
        @InjectQueue(Queues.NOTIFICATIONS) private readonly notifications: Queue,
    ) {
        super();
    }

    async process(job: Job): Promise<unknown> {
        switch (job.name) {
            case SyncJobNames.RUN_SOURCE: {
                const { code, syncJobId, triggeredBy, jobType } = job.data as { code: SourceCode; syncJobId?: string; triggeredBy?: string; jobType?: string };
                await this.sync.runSource(code, { syncJobId, triggeredBy: triggeredBy ?? 'scheduler', jobType });
                return { ok: true };
            }
            case SyncJobNames.BACKFILL_SLICE: {
                const { runId } = job.data as { runId: string };
                await this.backfill.runSlice(runId);
                return { ok: true };
            }
            case SyncJobNames.BACKFILL_WATCHDOG:
                return this.backfill.recoverStalled();
            case SyncJobNames.HEALTH_CHECK:
                await this.health.checkAll();
                return { ok: true };
            case SyncJobNames.REFRESH_STATUSES: {
                const result = await this.statusRefresh.refresh();
                if (result.closedIds.length) {
                    await this.notifications.add(NotificationJobNames.STATUS_CHANGES, {
                        changes: result.closedIds.map((id) => ({ id, from: 'ACTIVE', to: 'CLOSED' })),
                    });
                }
                return result;
            }
            case SyncJobNames.SYNC_CONSULTATION_COMMENTS:
                return this.consultationComments.syncDueConsultations();
            default:
                this.logger.warn(`Unknown sync job ${job.name}`);
                return null;
        }
    }
}
