import { Module } from '@nestjs/common';
import { PrismaModule } from '@/core/databases/prisma/prisma.module';
import { ProcurementIntegrationModule } from '@/integrations/procurement/procurement.module';
import { EntityResolutionService } from './services/entity-resolution.service';
import { PersistenceService } from './services/persistence.service';
import { SourceRegistryService } from './services/source-registry.service';
import { SourceHealthService } from './services/source-health.service';
import { CpvSyncService } from './services/cpv-sync.service';
import { EnrichmentService } from './services/enrichment.service';
import { StatusRefreshService } from './services/status-refresh.service';
import { SyncService } from './services/sync.service';
import { BackfillService } from './services/backfill.service';

/** Data ingestion pipeline: sync orchestration, normalization persistence, dedup, health. */
@Module({
    imports: [PrismaModule, ProcurementIntegrationModule],
    providers: [EntityResolutionService, PersistenceService, SourceRegistryService, SourceHealthService, CpvSyncService, EnrichmentService, StatusRefreshService, SyncService, BackfillService],
    exports: [SyncService, BackfillService, SourceRegistryService, SourceHealthService, StatusRefreshService, CpvSyncService, ProcurementIntegrationModule],
})
export class IngestionModule {}
