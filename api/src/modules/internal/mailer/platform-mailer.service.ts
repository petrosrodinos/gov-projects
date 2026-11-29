import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ResendMailService } from '@/integrations/notifications/resend/services/mail.service';
import { APP_NAME } from '@/shared/config/email';
import { EmailTemplates } from '@/integrations/notifications/resend/interfaces/mail.interfaces';

export interface PlatformEmail {
    to: string;
    subject: string;
    title: string;
    intro?: string;
    items?: { label: string; meta?: string; url?: string }[];
    ctaUrl?: string;
    ctaLabel?: string;
    footer?: string;
}

export { APP_NAME };

/** Facade for transactional platform emails (notifications, invitations). */
@Injectable()
export class PlatformMailerService {
    private readonly logger = new Logger(PlatformMailerService.name);
    private readonly from: string;
    private readonly enabled: boolean;
    readonly appUrl: string;

    constructor(
        private readonly mail: ResendMailService,
        configService: ConfigService,
    ) {
        const address = configService.get<string>('EMAIL_FROM') ?? 'info@appointmy.com';
        const name = configService.get<string>('EMAIL_FROM_NAME') ?? APP_NAME;
        this.from = `${name} <${address}>`;
        this.enabled = !!configService.get<string>('RESEND_API_KEY');
        this.appUrl = (configService.get<string>('APP_URL') ?? 'http://localhost:5173').replace(/\/$/, '');
    }

    async send(email: PlatformEmail): Promise<boolean> {
        if (!this.enabled) {
            this.logger.warn(`Email disabled (RESEND_API_KEY missing); would send "${email.subject}" to ${email.to}`);
            return false;
        }
        await this.mail.sendEmail({
            to: email.to,
            from: this.from,
            subject: email.subject,
            template_id: EmailTemplates.PLATFORM_NOTIFICATION,
            dynamic_template_data: { appName: APP_NAME, ...email },
        });
        return true;
    }

    url(path: string): string {
        return `${this.appUrl}${path.startsWith('/') ? path : `/${path}`}`;
    }
}
