import { Module } from '@nestjs/common';
import { PrismaModule } from '@/core/databases/prisma/prisma.module';
import { MarketModule } from '@/modules/market/market.module';
import { DashboardService } from './dashboard.service';
import { DashboardController } from './dashboard.controller';

@Module({
    imports: [PrismaModule, MarketModule],
    controllers: [DashboardController],
    providers: [DashboardService],
})
export class DashboardModule {}
