import { Module } from '@nestjs/common';
import { PrismaModule } from '@/core/databases/prisma/prisma.module';
import { GcsIntegrationModule } from '@/integrations/storage/gcs/gcs.module';
import { IntelligenceModule } from '@/modules/intelligence/intelligence.module';
import { ProposalsService } from './proposals.service';
import { ProposalsController } from './proposals.controller';

@Module({
    imports: [PrismaModule, GcsIntegrationModule, IntelligenceModule],
    controllers: [ProposalsController],
    providers: [ProposalsService],
})
export class ProposalsModule {}
