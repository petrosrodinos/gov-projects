import { Global, Module } from '@nestjs/common';
import { ResendModule } from '@/integrations/notifications/resend/resend.module';
import { PlatformMailerService } from './platform-mailer.service';

@Global()
@Module({
    imports: [ResendModule],
    providers: [PlatformMailerService],
    exports: [PlatformMailerService],
})
export class MailerModule {}
