import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { NotificationJobNames, Queues, SyncJobNames } from '@/core/queues/queues.constants';
import { SOURCES } from '@/integrations/procurement/config/source-registry';

const TZ = 'Europe/Athens';

/**
 * Registers repeatable BullMQ job schedulers (idempotent upserts, safe across instances).
 * Frequencies are deliberately conservative to avoid hammering government systems.
 */
@Injectable()
export class SchedulerService implements OnApplicationBootstrap {
    private readonly logger = new Logger(SchedulerService.name);

    constructor(
        private readonly configService: ConfigService,
        @InjectQueue(Queues.SYNC) private readonly syncQueue: Queue,
        @InjectQueue(Queues.NOTIFICATIONS) private readonly notificationsQueue: Queue,
    ) {}

    async onApplicationBootstrap() {
        const enabled = String(this.configService.get('SYNC_ENABLED') ?? 'true') === 'true';
        try {
            if (!enabled) {
                await this.removeAll();
                this.logger.warn('SYNC_ENABLED=false — scheduled synchronization disabled');
                return;
            }
            await this.register();
        } catch (error) {
            this.logger.error(`Failed to register schedulers: ${error.message}`);
        }
    }

    private async register() {
        for (const source of SOURCES.filter((s) => s.schedule)) {
            await this.syncQueue.upsertJobScheduler(`source:${source.code}`, { pattern: source.schedule!, tz: TZ }, { name: SyncJobNames.RUN_SOURCE, data: { code: source.code, triggeredBy: 'scheduler' } });
        }
        await this.syncQueue.upsertJobScheduler('refresh-statuses', { pattern: '*/15 * * * *', tz: TZ }, { name: SyncJobNames.REFRESH_STATUSES });
        await this.syncQueue.upsertJobScheduler('consultation-comments', { pattern: '*/15 * * * *', tz: TZ }, { name: SyncJobNames.SYNC_CONSULTATION_COMMENTS });
        await this.syncQueue.upsertJobScheduler('backfill-watchdog', { pattern: '*/5 * * * *', tz: TZ }, { name: SyncJobNames.BACKFILL_WATCHDOG });
        await this.syncQueue.upsertJobScheduler('health-check', { pattern: '*/10 * * * *', tz: TZ }, { name: SyncJobNames.HEALTH_CHECK });
        await this.notificationsQueue.upsertJobScheduler('deadline-scan', { pattern: '0 8 * * *', tz: TZ }, { name: NotificationJobNames.DEADLINE_SCAN });
        await this.notificationsQueue.upsertJobScheduler('saved-searches', { pattern: '30 * * * *', tz: TZ }, { name: NotificationJobNames.SAVED_SEARCHES });
        this.logger.log('Job schedulers registered');
    }

    private async removeAll() {
        for (const queue of [this.syncQueue, this.notificationsQueue]) {
            const schedulers = await queue.getJobSchedulers();
            for (const s of schedulers) await queue.removeJobScheduler(s.key);
        }
    }
}
