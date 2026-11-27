import { Module } from '@nestjs/common';
import { PrismaModule } from '@/core/databases/prisma/prisma.module';
import { OrganizationsService } from './services/organizations.service';
import { InvitationsService } from './services/invitations.service';
import { InvitationsController, OrganizationsController } from './organizations.controller';

@Module({
    imports: [PrismaModule],
    controllers: [OrganizationsController, InvitationsController],
    providers: [OrganizationsService, InvitationsService],
    exports: [OrganizationsService, InvitationsService],
})
export class OrganizationsModule {}
