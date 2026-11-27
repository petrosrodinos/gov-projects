import { Module } from '@nestjs/common';
import { PrismaModule } from '@/core/databases/prisma/prisma.module';
import { OpportunitiesModule } from '@/modules/opportunities/opportunities.module';
import { MarketModule } from '@/modules/market/market.module';
import { SearchService } from './search.service';
import { SearchController } from './search.controller';

@Module({
    imports: [PrismaModule, OpportunitiesModule, MarketModule],
    controllers: [SearchController],
    providers: [SearchService],
    exports: [SearchService],
})
export class SearchModule {}
