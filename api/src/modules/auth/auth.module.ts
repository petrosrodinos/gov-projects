import { Logger, Module } from '@nestjs/common';
import { PrismaModule } from '@/core/databases/prisma/prisma.module';
import { CreateJwtServiceModule } from '@/shared/utils/jwt/jwt.module';
import { ResendModule } from '@/integrations/notifications/resend/resend.module';
import { GcsIntegrationModule } from '@/integrations/storage/gcs/gcs.module';
import { OrganizationsModule } from '@/modules/organizations/organizations.module';
import { EmailAuthService } from './services/email.service';
import { EmailAuthController } from './controllers/email.controller';
import { AccountDeletionService } from './services/account-deletion.service';
import { PasswordService } from './services/password.service';
import { PasswordController } from './controllers/password.controller';
import { JwtStrategy } from './strategies/jwt.strategy';

@Module({
    imports: [PrismaModule, CreateJwtServiceModule, ResendModule, OrganizationsModule, GcsIntegrationModule],
    providers: [EmailAuthService, AccountDeletionService, PasswordService, JwtStrategy, Logger],
    controllers: [EmailAuthController, PasswordController],
    exports: [AccountDeletionService],
})
export class AuthModule {}
