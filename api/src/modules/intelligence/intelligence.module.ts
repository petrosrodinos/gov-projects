import { Module } from '@nestjs/common';
import { PrismaModule } from '@/core/databases/prisma/prisma.module';
import { DocumentsModule } from '@/modules/documents/documents.module';
import { ComparablesService } from './comparables.service';
import { AnalysisService } from './analysis.service';
import { PricingService } from './pricing.service';
import { BidAnalysisService } from './bid-analysis.service';
import { IntelligenceController } from './intelligence.controller';

@Module({
    imports: [PrismaModule, DocumentsModule],
    controllers: [IntelligenceController],
    providers: [ComparablesService, AnalysisService, PricingService, BidAnalysisService],
    exports: [ComparablesService, AnalysisService, PricingService, BidAnalysisService, DocumentsModule],
})
export class IntelligenceModule {}
