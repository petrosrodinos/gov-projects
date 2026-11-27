import { Module } from '@nestjs/common';
import { PrismaModule } from '@/core/databases/prisma/prisma.module';
import { SearchModule } from '@/modules/search/search.module';
import { IntelligenceModule } from '@/modules/intelligence/intelligence.module';
import { AssistantService } from './assistant.service';
import { AssistantController } from './assistant.controller';

@Module({
    imports: [PrismaModule, SearchModule, IntelligenceModule],
    controllers: [AssistantController],
    providers: [AssistantService],
})
export class AssistantModule {}
