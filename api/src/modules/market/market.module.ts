import { Module } from '@nestjs/common';
import { PrismaModule } from '@/core/databases/prisma/prisma.module';
import { ProcurementIntegrationModule } from '@/integrations/procurement/procurement.module';
import { MarketScopeService } from './services/market-scope.service';
import { HistoricalService } from './services/historical.service';
import { AnalyticsService } from './services/analytics.service';
import { CompetitorsService } from './services/competitors.service';
import { ConsultationsService } from './services/consultations.service';
import { ConsultationCommentsService } from './services/consultation-comments.service';
import { ReferenceService } from './services/reference.service';
import { NetworkService } from './services/network.service';
import { MarketController, ReferenceController } from './market.controller';

@Module({
    imports: [PrismaModule, ProcurementIntegrationModule],
    controllers: [MarketController, ReferenceController],
    providers: [MarketScopeService, HistoricalService, AnalyticsService, CompetitorsService, ConsultationsService, ConsultationCommentsService, ReferenceService, NetworkService],
    exports: [MarketScopeService, HistoricalService, AnalyticsService, CompetitorsService, ConsultationsService, ConsultationCommentsService, ReferenceService],
})
export class MarketModule {}
