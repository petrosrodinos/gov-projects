import { Module } from '@nestjs/common';
import { IngestionModule } from '@/modules/ingestion/ingestion.module';
import { MatchingModule } from '@/modules/matching/matching.module';
import { NotificationsModule } from '@/modules/notifications/notifications.module';
import { DocumentsModule } from '@/modules/documents/documents.module';
import { SavedSearchesModule } from '@/modules/saved-searches/saved-searches.module';
import { MarketModule } from '@/modules/market/market.module';
import { SyncProcessor } from './processors/sync.processor';
import { MatchingProcessor } from './processors/matching.processor';
import { DocumentsProcessor } from './processors/documents.processor';
import { NotificationsProcessor } from './processors/notifications.processor';
import { AiProcessor } from './processors/ai.processor';
import { SchedulerService } from './schedulers/scheduler.service';

/** Queue workers and job schedulers (isolated from the request path). */
@Module({
    imports: [IngestionModule, MatchingModule, NotificationsModule, DocumentsModule, SavedSearchesModule, MarketModule],
    providers: [SyncProcessor, MatchingProcessor, DocumentsProcessor, NotificationsProcessor, AiProcessor, SchedulerService],
})
export class BackgroundModule {}
