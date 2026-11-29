export const BULL_BOARD_ADAPTER = 'BULL_BOARD_ADAPTER';

/** Queue names. Long-running work never runs inside HTTP handlers. */
export const Queues = {
    SYNC: 'procurement-sync',
    MATCHING: 'opportunity-matching',
    DOCUMENTS: 'document-processing',
    NOTIFICATIONS: 'notifications',
    AI: 'ai-analysis',
} as const;

export type QueueName = (typeof Queues)[keyof typeof Queues];

export const ALL_QUEUES: QueueName[] = Object.values(Queues);

export const SyncJobNames = {
    RUN_SOURCE: 'run-source',
    HEALTH_CHECK: 'health-check',
    REFRESH_STATUSES: 'refresh-statuses',
    SYNC_CONSULTATION_COMMENTS: 'sync-consultation-comments',
    BACKFILL_SLICE: 'backfill-slice',
    BACKFILL_WATCHDOG: 'backfill-watchdog',
} as const;

export const MatchingJobNames = {
    MATCH_OPPORTUNITIES: 'match-opportunities',
    MATCH_PROJECT: 'match-project',
    EMBED_OPPORTUNITIES: 'embed-opportunities',
} as const;

export const DocumentJobNames = {
    EXTRACT_TEXT: 'extract-text',
} as const;

export const NotificationJobNames = {
    DELIVER_EMAIL: 'deliver-email',
    DEADLINE_SCAN: 'deadline-scan',
    SAVED_SEARCHES: 'saved-searches',
    STATUS_CHANGES: 'status-changes',
    NEW_CONSULTATIONS: 'new-consultations',
} as const;

export const AiJobNames = {
    PROJECT_AI_MATCH: 'project-ai-match',
} as const;

export const DEFAULT_JOB_OPTIONS = {
    attempts: 3,
    backoff: { type: 'exponential' as const, delay: 30_000 },
    removeOnComplete: { age: 7 * 24 * 3600, count: 1000 },
    removeOnFail: { age: 30 * 24 * 3600, count: 5000 },
};
