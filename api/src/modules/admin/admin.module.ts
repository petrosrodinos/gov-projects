import { Module } from '@nestjs/common';
import { PrismaModule } from '@/core/databases/prisma/prisma.module';
import { IngestionModule } from '@/modules/ingestion/ingestion.module';
import { AdminService } from './admin.service';
import { AdminController } from './admin.controller';

@Module({
    imports: [PrismaModule, IngestionModule],
    controllers: [AdminController],
    providers: [AdminService],
})
export class AdminModule {}
