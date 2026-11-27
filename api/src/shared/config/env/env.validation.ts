import { z } from 'zod';
import { parseCorsUrls } from '../cors';

const EnvSchema = z.object({
    NODE_ENV: z.enum(['local', 'development', 'test', 'staging', 'production']),
    PORT: z.coerce.number().default(3000),
    APP_URL: z.string().url().optional(),
    LANDING_URL: z.string().url().optional(),
    CORS_URLS: z.preprocess(
        parseCorsUrls,
        z.array(z.string().url()).optional(),
    ),
    API_URL: z.string().url().optional(),
    DATABASE_URL: z.string().url(),
    REDIS_URL: z.string().optional(),
    CACHE_TTL_SECONDS: z.coerce.number().optional(),
    JWT_SECRET: z.string(),
    JWT_EXPIRATION_TIME: z.string().optional(),
    RESEND_API_KEY: z.string().optional(),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().optional(),
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),
    SMTP_SECURE: z.enum(['true', 'false']).optional(),
    SMTP_FROM: z.string().optional(),
    SMTP_FROM_NAME: z.string().optional(),
    TWILIO_ACCOUNT_SID: z.string().optional(),
    TWILIO_AUTH_TOKEN: z.string().optional(),
    GOOGLE_MAPS_API_KEY: z.string().optional(),
    GCS_PROJECT_ID: z.string().optional(),
    GCS_BUCKET_NAME: z.string().optional(),
    GCS_CREDENTIALS_JSON_BASE64: z.string().optional(),
    GCS_CREDENTIALS: z.string().optional(),
    STRIPE_PUBLISHABLE_KEY: z.string().optional(),
    STRIPE_SECRET_KEY: z.string().optional(),
    STRIPE_WEBHOOK_SECRET: z.string().optional(),
    OPENAI_API_KEY: z.string().optional(),
    BULL_BOARD_USER: z.string().optional(),
    BULL_BOARD_PASSWORD: z.string().optional(),
    EMAIL_FROM: z.string().optional(),
    EMAIL_FROM_NAME: z.string().optional(),
    AI_MODEL_FAST: z.string().default('gpt-4o-mini'),
    AI_MODEL_SMART: z.string().default('gpt-4o'),
    AI_EMBEDDING_MODEL: z.string().default('text-embedding-3-small'),
    AI_MAX_INPUT_CHARS: z.coerce.number().default(24000),
    AI_CACHE_TTL_SECONDS: z.coerce.number().default(86400),
    AI_AUTO_MATCH_MIN_RULE_SCORE: z.coerce.number().default(45),
    KIMDIS_BASE_URL: z.string().url().default('https://cerpp.eprocurement.gov.gr/khmdhs-opendata'),
    KIMDIS_SYNC_REQUESTS: z.enum(['approved', 'all', 'none']).default('approved'),
    ESIDIS_SERVICES_BASE_URL: z.string().url().default('https://nepps-search.eprocurement.gov.gr/actSearch'),
    ESIDIS_WORKS_BASE_URL: z.string().url().default('https://pwgopendata.eprocurement.gov.gr/actSearchErgwn'),
    CONSULTATIONS_BASE_URL: z.string().url().default('https://cerpp.eprocurement.gov.gr/deliberationWebApi'),
    CONSULTATIONS_PUBLIC_URL: z.string().url().default('https://cerpp.eprocurement.gov.gr/deliberation'),
    CPV_BASE_URL: z.string().url().default('https://cerpp.eprocurement.gov.gr/CpvWebApi'),
    TECH_SPECS_URL: z.string().url().default('https://nepps-search.eprocurement.gov.gr/techSpecs/faces/techSpecs_data.jspx'),
    SYNC_ENABLED: z.enum(['true', 'false']).default('true'),
    SYNC_BACKFILL_DAYS: z.coerce.number().default(30),
    SYNC_MAX_PAGES_PER_RUN: z.coerce.number().default(60),
    SOURCE_MAX_REQUESTS_PER_MINUTE: z.coerce.number().default(40),
    SOURCE_REQUEST_TIMEOUT_MS: z.coerce.number().default(30000),
    THROTTLE_TTL_SECONDS: z.coerce.number().default(60),
    THROTTLE_LIMIT: z.coerce.number().default(300),
});

export function validateEnv(config: Record<string, unknown>) {
    const parsed = EnvSchema.safeParse(config);

    if (!parsed.success) {
        console.error(parsed.error.format());
        throw new Error('Invalid environment variables');
    }

    return parsed.data;
}

export type EnvConfig = z.infer<typeof EnvSchema>;
