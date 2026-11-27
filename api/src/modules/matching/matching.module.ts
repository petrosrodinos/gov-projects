import { Module } from '@nestjs/common';
import { PrismaModule } from '@/core/databases/prisma/prisma.module';
import { NotificationsModule } from '@/modules/notifications/notifications.module';
import { MatchingService } from './matching.service';

@Module({
    imports: [PrismaModule, NotificationsModule],
    providers: [MatchingService],
    exports: [MatchingService],
})
export class MatchingModule {}
