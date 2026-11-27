import { Global, Module } from '@nestjs/common';
import { PrismaModule } from '@/core/databases/prisma/prisma.module';
import { AiIntegrationModule } from '@/integrations/ai/ai.module';
import { ProcurementAiService } from './procurement-ai.service';
import { AiQuotaService } from './ai-quota.service';

@Global()
@Module({
    imports: [PrismaModule, AiIntegrationModule],
    providers: [ProcurementAiService, AiQuotaService],
    exports: [ProcurementAiService, AiQuotaService],
})
export class ProcurementAiModule {}
