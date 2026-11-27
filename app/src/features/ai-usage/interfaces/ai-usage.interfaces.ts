import type { Paginated } from "@/features/procurement/interfaces/procurement.interfaces";

/** `platform` = every organization (platform admins); `organization` = the active organization (its admins). */
export const AiUsageScopes = { PLATFORM: "platform", ORGANIZATION: "organization" } as const;
export type AiUsageScope = (typeof AiUsageScopes)[keyof typeof AiUsageScopes];

/** One status per call, derived server-side (blocked > cached > failed > success). */
export const AiUsageStatuses = { SUCCESS: "success", CACHED: "cached", FAILED: "failed", BLOCKED: "blocked" } as const;
export type AiUsageStatus = (typeof AiUsageStatuses)[keyof typeof AiUsageStatuses];

export const AiUsageSortFields = { CREATED_AT: "created_at", COST: "cost", LATENCY: "latency_ms", INPUT_TOKENS: "input_tokens", OUTPUT_TOKENS: "output_tokens" } as const;
export type AiUsageSortField = (typeof AiUsageSortFields)[keyof typeof AiUsageSortFields];
export type SortOrder = "asc" | "desc";

export const AiUsageWindows = { WEEK: 7, MONTH: 30, QUARTER: 90 } as const;

export interface AiUsageUserRef {
  id: string | null;
  email: string;
  full_name: string | null;
}

export interface AiUsageOrganizationRef {
  id: string | null;
  name: string;
}

export interface AiUsageLog {
  id: string;
  created_at: string;
  feature: string;
  model: string;
  prompt_version: string | null;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  cost: number;
  cached: boolean;
  success: boolean;
  blocked: boolean;
  status: AiUsageStatus;
  latency_ms: number | null;
  error: string | null;
  organization: AiUsageOrganizationRef | null;
  user: AiUsageUserRef | null;
}

/** Table filters (all optional; `from`/`to` are inclusive YYYY-MM-DD days in UTC). */
export interface AiUsageLogFilters {
  search?: string;
  feature?: string;
  model?: string;
  status?: AiUsageStatus;
  organization_id?: string;
  user_id?: string;
  from?: string;
  to?: string;
}

export interface AiUsageLogQuery extends AiUsageLogFilters {
  page: number;
  limit: number;
  order_by: AiUsageSortField;
  order: SortOrder;
}

export type AiUsageLogPage = Paginated<AiUsageLog>;

export interface AiUsageFacets {
  features: string[];
  models: string[];
  organizations: AiUsageOrganizationRef[];
  users: AiUsageUserRef[];
}

export interface AiQuotaStatus {
  month: string;
  period_start: string;
  period_end: string;
  cost: number;
  calls: number;
  budget: number | null;
  call_limit: number | null;
  cost_pct: number | null;
  calls_pct: number | null;
  usage_pct: number | null;
  warning: boolean;
  exceeded: boolean;
}

export interface AiUsageDaily {
  day: string;
  calls: number;
  cost: number;
  cached: number;
  failed: number;
  blocked: number;
  input_tokens: number;
  output_tokens: number;
}

export interface AiUsageTotals {
  calls: number;
  cost: number;
  cached: number;
  failed: number;
  blocked: number;
  input_tokens: number;
  output_tokens: number;
  avg_latency_ms: number | null;
}

export interface AiUsageReport {
  days: number;
  since: string;
  totals: AiUsageTotals;
  daily: AiUsageDaily[];
  by_feature: { feature: string; calls: number; cost: number; input_tokens: number; output_tokens: number; avg_latency_ms: number | null }[];
  by_model: { model: string; calls: number; cost: number; input_tokens: number; output_tokens: number }[];
  by_organization: { organization: AiUsageOrganizationRef; calls: number; cost: number }[];
  by_user: { user: AiUsageUserRef; calls: number; cost: number }[];
  /** Present for organization-scoped reports. */
  quota: AiQuotaStatus | null;
}

/** `null` removes a limit; omitted keeps the current value. */
export interface UpdateAiLimitsDto {
  ai_monthly_budget?: number | null;
  ai_monthly_call_limit?: number | null;
}
