import { EmailTemplates } from '@/integrations/notifications/resend/interfaces/mail.interfaces';

export const APP_NAME = 'Procurement Intelligence';
const DEFAULT_EMAIL_ADDRESS = 'info@appointmy.com';

/** Resolved lazily so values from ConfigModule/.env are available (env is loaded after module evaluation). */
const address = () => process.env.EMAIL_FROM ?? DEFAULT_EMAIL_ADDRESS;
const sender = () => `${process.env.EMAIL_FROM_NAME ?? APP_NAME} <${address()}>`;

export const EmailConfig = {
    email_addresses: {
        get verification() { return sender(); },
        get confirmation() { return sender(); },
        get alert() { return sender(); },
    },
    templates: {
        waitlist: {
            subject: `You're on the ${APP_NAME} waitlist`,
            template_id: EmailTemplates.WAITLIST,
        },
        password_reset: {
            subject: 'Reset your password',
            template_id: EmailTemplates.PASSWORD_RESET,
        },
    },
};
