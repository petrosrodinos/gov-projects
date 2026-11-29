import { Module } from '@nestjs/common';
import { PrismaModule } from '@/core/databases/prisma/prisma.module';
import { IngestionModule } from '@/modules/ingestion/ingestion.module';
import { AdminService } from './admin.service';
import { AdminController } from './admin.controller';
import { AdminBackfillController } from './admin-backfill.controller';

@Module({
    imports: [PrismaModule, IngestionModule],
    controllers: [AdminController, AdminBackfillController],
    providers: [AdminService],
})
export class AdminModule {}
