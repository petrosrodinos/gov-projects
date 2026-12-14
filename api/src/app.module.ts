import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ConfigService } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule } from './shared/config/env/env.module';
import { PrismaModule } from './core/databases/prisma/prisma.module';
import { RedisModule } from './core/databases/redis/redis.module';
import { QueuesModule } from './core/queues/queues.module';
import { BullBoardModule } from './core/queues/bull-board.module';
import { MailModule } from './modules/internal/mail/mail.module';
import { SmsModule } from './modules/internal/sms/sms.module';
import { AiModule } from './modules/internal/ai/ai.module';
import { RedisCacheModule } from './modules/internal/redis-cache/redis-cache.module';
import { MailerModule } from './modules/internal/mailer/mailer.module';
import { AuthModule } from './modules/auth/auth.module';
import { HealthModule } from './modules/health/health.module';
import { AuditModule } from './modules/audit/audit.module';
import { FiltersModule } from './modules/filters/filters.module';
import { ProcurementAiModule } from './modules/ai/ai.module';
import { OrganizationsModule } from './modules/organizations/organizations.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { OpportunitiesModule } from './modules/opportunities/opportunities.module';
import { IntelligenceModule } from './modules/intelligence/intelligence.module';
import { MarketModule } from './modules/market/market.module';
import { CollaborationModule } from './modules/collaboration/collaboration.module';
import { ProposalsModule } from './modules/proposals/proposals.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { SavedItemsModule } from './modules/saved-items/saved-items.module';
import { SavedSearchesModule } from './modules/saved-searches/saved-searches.module';
import { SearchModule } from './modules/search/search.module';
import { AssistantModule } from './modules/assistant/assistant.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { AdminModule } from './modules/admin/admin.module';
import { AiUsageModule } from '@/modules/ai-usage/ai-usage.module';
import { IngestionModule } from './modules/ingestion/ingestion.module';
import { BackgroundModule } from './background/background.module';
import { McpModule } from './modules/mcp/mcp.module';

@Module({
    imports: [
        ConfigModule,
        ThrottlerModule.forRootAsync({
            inject: [ConfigService],
            useFactory: (config: ConfigService) => [
                { name: 'default', ttl: Number(config.get('THROTTLE_TTL_SECONDS') ?? 60) * 1000, limit: Number(config.get('THROTTLE_LIMIT') ?? 300) },
            ],
        }),
        // Infrastructure
        PrismaModule,
        RedisModule,
        QueuesModule,
        BullBoardModule,
        // Internal facades (template)
        MailModule,
        SmsModule,
        AiModule,
        RedisCacheModule,
        MailerModule,
        // Cross-cutting
        AuditModule,
        FiltersModule,
        ProcurementAiModule,
        // Domain
        AuthModule,
        HealthModule,
        OrganizationsModule,
        ProjectsModule,
        OpportunitiesModule,
        IntelligenceModule,
        MarketModule,
        CollaborationModule,
        ProposalsModule,
        NotificationsModule,
        SavedItemsModule,
        SavedSearchesModule,
        SearchModule,
        AssistantModule,
        DashboardModule,
        AdminModule,
        AiUsageModule,
        IngestionModule,
        McpModule,
        // Background workers & schedulers
        BackgroundModule,
    ],
    controllers: [AppController],
    providers: [AppService, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule { }
