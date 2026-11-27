import { Module } from '@nestjs/common';
import { PrismaModule } from '@/core/databases/prisma/prisma.module';
import { AiUsageService } from './ai-usage.service';
import { AdminAiUsageController } from './controllers/admin-ai-usage.controller';
import { OrganizationAiUsageController } from './controllers/organization-ai-usage.controller';

/** AI usage reporting, per-call log, CSV export and monthly limits (quota enforcement lives in ProcurementAiModule). */
@Module({
    imports: [PrismaModule],
    controllers: [AdminAiUsageController, OrganizationAiUsageController],
    providers: [AiUsageService],
    exports: [AiUsageService],
})
export class AiUsageModule {}
