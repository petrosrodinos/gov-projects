import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { NotificationJobNames, Queues } from '@/core/queues/queues.constants';
import { NotificationsService } from '@/modules/notifications/notifications.service';
import { SavedSearchesService } from '@/modules/saved-searches/saved-searches.service';

@Processor(Queues.NOTIFICATIONS, { concurrency: 3 })
export class NotificationsProcessor extends WorkerHost {
    private readonly logger = new Logger(NotificationsProcessor.name);

    constructor(
        private readonly notifications: NotificationsService,
        private readonly savedSearches: SavedSearchesService,
    ) {
        super();
    }

    async process(job: Job): Promise<unknown> {
        switch (job.name) {
            case NotificationJobNames.DELIVER_EMAIL:
                await this.notifications.deliverEmail(job.data.notificationId);
                return { ok: true };
            case NotificationJobNames.DEADLINE_SCAN:
                await this.notifications.deadlineScan();
                return { ok: true };
            case NotificationJobNames.SAVED_SEARCHES:
                return this.savedSearches.runScheduled();
            case NotificationJobNames.STATUS_CHANGES:
                await this.notifications.dispatchStatusChanges(job.data.changes ?? []);
                return { ok: true };
            case NotificationJobNames.NEW_CONSULTATIONS:
                await this.notifications.dispatchNewConsultations(job.data.consultationIds ?? []);
                return { ok: true };
            default:
                this.logger.warn(`Unknown notification job ${job.name}`);
                return null;
        }
    }
}
