import type { SourceHealth } from "@/features/procurement/interfaces/procurement.interfaces";
import type { RoleType } from "@/features/user/interfaces/user.interface";

/** Paginated envelope returned by every admin list endpoint. */
export interface AdminPaginated<T> {
  data: T[];
  pagination: { total: number; page: number; limit: number; total_pages: number; has_next: boolean; has_prev: boolean };
}

export interface AdminListQuery {
  page?: number;
  limit?: number;
  search?: string;
}

// ── Enums ────────────────────────────────────────────────────────────────────

export const SyncStatuses = {
  QUEUED: "QUEUED",
  RUNNING: "RUNNING",
  SUCCEEDED: "SUCCEEDED",
  PARTIAL: "PARTIAL",
  FAILED: "FAILED",
} as const;
export type SyncStatus = (typeof SyncStatuses)[keyof typeof SyncStatuses];

export const SyncJobTypes = {
  INCREMENTAL: "INCREMENTAL",
  BACKFILL: "BACKFILL",
  REFERENCE: "REFERENCE",
  ENRICHMENT: "ENRICHMENT",
  HEALTH: "HEALTH",
} as const;
export type SyncJobType = (typeof SyncJobTypes)[keyof typeof SyncJobTypes];

/** Job types an admin can trigger manually. */
export type ManualSyncJobType = typeof SyncJobTypes.INCREMENTAL | typeof SyncJobTypes.BACKFILL;

export const IntegrationMethods = {
  OPEN_DATA_API: "OPEN_DATA_API",
  JSON_ENDPOINT: "JSON_ENDPOINT",
  RSS: "RSS",
  STRUCTURED_PAGE: "STRUCTURED_PAGE",
  BROWSER: "BROWSER",
} as const;
export type IntegrationMethod = (typeof IntegrationMethods)[keyof typeof IntegrationMethods];

export const SourceRoles = {
  DISCOVERY: "discovery",
  ENRICHMENT: "enrichment",
  REFERENCE: "reference",
  LOOKUP: "lookup",
} as const;
export type SourceRole = (typeof SourceRoles)[keyof typeof SourceRoles];

export const SystemCheckStatuses = { OK: "OK", DOWN: "DOWN" } as const;
export type SystemCheckStatus = (typeof SystemCheckStatuses)[keyof typeof SystemCheckStatuses];


// ── System / overview ────────────────────────────────────────────────────────

export interface SystemHealth {
  database: SystemCheckStatus;
  database_ms: number;
  redis: SystemCheckStatus;
  uptime_s: number;
  memory_mb: number;
  node: string;
}

export interface SourceHealthSummary {
  code: string;
  name: string;
  health: SourceHealth;
  last_success_at: string | null;
}

export interface AdminOverview {
  tenants: { organizations: number; users: number; active_users_30d: number };
  data_volume: { opportunities: number; active_opportunities: number; consultations: number; awards: number; contracts: number; payments: number; cpvs: number; documents: number };
  sync: { failed_jobs_7d: number; sources: SourceHealthSummary[] };
  ai_usage_30d: { calls: number; cost_usd: number; input_tokens: number; output_tokens: number };
  notifications_30d: number;
  system: SystemHealth;
}

// ── Tenants ──────────────────────────────────────────────────────────────────

export interface AdminOrganization {
  id: string;
  name: string;
  slug: string;
  country_code: string | null;
  created_at: string;
  _count: { memberships: number; projects: number; proposals: number };
  /** Monthly AI limits (null = unlimited) and month-to-date billable usage. */
  ai_monthly_budget: number | null;
  ai_monthly_call_limit: number | null;
  ai_month_cost: number;
  ai_month_calls: number;
}

export interface AdminUser {
  id: string;
  email: string;
  full_name: string | null;
  role: RoleType;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
  _count: { memberships: number };
}

export interface UpdateAdminUserDto {
  role?: RoleType;
  is_active?: boolean;
}

// ── Sources ──────────────────────────────────────────────────────────────────

export interface SourceDiscovery {
  code: string;
  name: string;
  method: string;
  baseUrl: string;
  datasets: string[];
  endpoints: { method: string; path: string; description: string }[];
  pagination: string;
  rateLimit: string;
  notes: string[];
}

export interface SourceCircuitState {
  open: boolean;
  until: number | null;
  failures: number;
}

export interface SyncCheckpoint {
  id: string;
  source_id: string;
  dataset: string;
  last_successful_sync: string | null;
  last_source_date: string | null;
  last_page: number | null;
  source_cursor: unknown;
  updated_at: string;
}

export interface SyncJob {
  id: string;
  source_id: string;
  dataset: string | null;
  job_type: SyncJobType | string;
  status: SyncStatus;
  triggered_by: string | null;
  queue_job_id: string | null;
  started_at: string | null;
  finished_at: string | null;
  duration_ms: number | null;
  records_fetched: number;
  records_created: number;
  records_updated: number;
  records_skipped: number;
  records_failed: number;
  error: string | null;
  cursor_before: unknown;
  cursor_after: unknown;
  params: unknown;
  created_at: string;
}

export interface SourceRef {
  code: string;
  name: string;
}

export interface SyncJobWithSource extends SyncJob {
  source: SourceRef;
}

export interface AdminSource {
  id: string;
  code: string;
  name: string;
  description: string | null;
  system_id: string;
  base_url: string;
  integration_method: IntegrationMethod | string;
  enabled: boolean;
  health: SourceHealth;
  last_success_at: string | null;
  last_failure_at: string | null;
  last_error: string | null;
  last_health_check_at: string | null;
  avg_response_ms: number | null;
  error_rate: number;
  records_retrieved: number;
  consecutive_failures: number;
  circuit_open_until: string | null;
  config: { role?: SourceRole; schedule?: string | null } & Record<string, unknown>;
  created_at: string;
  updated_at: string;
  system: { name: string; country_code: string };
  checkpoints: SyncCheckpoint[];
  discovery: SourceDiscovery | null;
  circuit: SourceCircuitState;
  last_job: SyncJob | null;
}

export interface SourceHealthCheckResult {
  health: SourceHealth;
  responseMs: number | null;
  message: string | null;
}

export interface TriggerSyncDto {
  code: string;
  job_type: ManualSyncJobType;
}

export const BackfillDatasets = {
  NOTICE: "notice",
  REQUEST: "request",
  AUCTION: "auction",
  CONTRACT: "contract",
  PAYMENT: "payment",
} as const;
export type BackfillDataset = (typeof BackfillDatasets)[keyof typeof BackfillDatasets];

export interface TriggerBackfillDto {
  code: string;
  date_from: string;
  date_to?: string;
  datasets?: BackfillDataset[];
}

export interface BackfillParams {
  backfill?: { dateFrom: string; dateTo: string };
  datasets?: BackfillDataset[] | null;
}

export interface SyncJobQuery {
  page?: number;
  limit?: number;
  source?: string;
  status?: SyncStatus;
}

// ── Errors ───────────────────────────────────────────────────────────────────

export interface IntegrationError {
  id: string;
  source_id: string;
  sync_job_id: string | null;
  endpoint: string | null;
  http_status: number | null;
  message: string;
  details: unknown;
  created_at: string;
  source: SourceRef;
}

export interface IntegrationErrorQuery {
  page?: number;
  limit?: number;
  source?: string;
}

// ── AI usage / notifications ─────────────────────────────────────────────────

export interface NotificationStats {
  days: number;
  by_type: { type: string; notifications: number; items: number | null }[];
  emailed: number;
  unread: number;
}

// ── Queues ───────────────────────────────────────────────────────────────────

export interface QueueStatus {
  name: string;
  counts: { waiting?: number; active?: number; completed?: number; failed?: number; delayed?: number };
  schedulers: { id: string; pattern: string | null; next: string | null }[];
  recent_failures: { id: string | null; name: string; failed_reason: string | null; attempts: number; finished_on: string | null }[];
}
