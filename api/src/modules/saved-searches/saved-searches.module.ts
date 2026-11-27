import { Module } from '@nestjs/common';
import { PrismaModule } from '@/core/databases/prisma/prisma.module';
import { OpportunitiesModule } from '@/modules/opportunities/opportunities.module';
import { MarketModule } from '@/modules/market/market.module';
import { NotificationsModule } from '@/modules/notifications/notifications.module';
import { SavedSearchesService } from './saved-searches.service';
import { SavedSearchesController } from './saved-searches.controller';

@Module({
    imports: [PrismaModule, OpportunitiesModule, MarketModule, NotificationsModule],
    controllers: [SavedSearchesController],
    providers: [SavedSearchesService],
    exports: [SavedSearchesService],
})
export class SavedSearchesModule {}
