import { Module } from '@nestjs/common';
import { PrismaModule } from '@/core/databases/prisma/prisma.module';
import { MatchingModule } from '@/modules/matching/matching.module';
import { NotificationsModule } from '@/modules/notifications/notifications.module';
import { OrganizationsModule } from '@/modules/organizations/organizations.module';
import { ProjectsService } from './projects.service';
import { ProjectsController } from './projects.controller';

@Module({
    imports: [PrismaModule, MatchingModule, NotificationsModule, OrganizationsModule],
    controllers: [ProjectsController],
    providers: [ProjectsService],
    exports: [ProjectsService],
})
export class ProjectsModule {}
