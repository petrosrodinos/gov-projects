import { Module } from '@nestjs/common';
import { PrismaModule } from '@/core/databases/prisma/prisma.module';
import { NotificationsModule } from '@/modules/notifications/notifications.module';
import { OrganizationsModule } from '@/modules/organizations/organizations.module';
import { CollaborationService } from './collaboration.service';
import { CollaborationController } from './collaboration.controller';

@Module({
    imports: [PrismaModule, NotificationsModule, OrganizationsModule],
    controllers: [CollaborationController],
    providers: [CollaborationService],
})
export class CollaborationModule {}
