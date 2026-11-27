import { Module } from '@nestjs/common';
import { PrismaModule } from '@/core/databases/prisma/prisma.module';
import { ProcurementIntegrationModule } from '@/integrations/procurement/procurement.module';
import { DocumentsService } from './documents.service';

@Module({
    imports: [PrismaModule, ProcurementIntegrationModule],
    providers: [DocumentsService],
    exports: [DocumentsService],
})
export class DocumentsModule {}
