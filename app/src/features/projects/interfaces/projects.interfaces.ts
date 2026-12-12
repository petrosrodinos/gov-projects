import type { FilterGroup, MatchFactor, MatchStatus, OpportunityListItem, ProcurementStage, RiskLevel, UserRef } from "@/features/procurement/interfaces/procurement.interfaces";
import type { Language } from "@/features/user/interfaces/user.interface";

export const ProjectStatuses = { ACTIVE: "ACTIVE", PAUSED: "PAUSED", ARCHIVED: "ARCHIVED" } as const;
export type ProjectStatus = (typeof ProjectStatuses)[keyof typeof ProjectStatuses];

export interface ProjectStats {
  total_matches: number;
  new_matches: number;
  active_matches: number;
  high_score_matches: number;
}

export interface ProjectFilter {
  id: string;
  project_id: string;
  name: string;
  definition: FilterGroup;
  semantic_criteria: string | null;
  is_active: boolean;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface Project {
  id: string;
  organization_id: string;
  name: string;
  description: string | null;
  goals: string | null;
  status: ProjectStatus;
  stages: ProcurementStage[];
  color: string | null;
  last_matched_at: string | null;
  created_at: string;
  updated_at: string;
  created_by: UserRef;
  stats: ProjectStats;
  _count?: { filters: number; saved_searches: number };
}

export interface ProjectDetail extends Project {
  filters: ProjectFilter[];
  saved_searches: { id: string; name: string; schedule: string; last_run_at: string | null; last_result_count: number | null }[];
  notification_rules: { id: string; name: string; events: string[]; channels: string[]; min_score: number | null; deadline_within_days: number | null; min_budget: number | null; enabled: boolean; user_id: string }[];
}

export interface ProjectFilterInput {
  name: string;
  definition: FilterGroup;
  semantic_criteria?: string;
  is_active?: boolean;
}

export interface ProjectNotificationSettings {
  enabled: boolean;
  channels: string[];
  min_score?: number;
  deadline_within_days?: number;
  min_budget?: number;
}

export interface CreateProjectDto {
  name: string;
  description?: string;
  goals?: string;
  stages?: ProcurementStage[];
  status?: ProjectStatus;
  color?: string;
  filter?: ProjectFilterInput;
  notifications?: ProjectNotificationSettings;
}

export type UpdateProjectDto = Partial<Omit<CreateProjectDto, "filter" | "notifications">>;

export interface ProjectMatch {
  id: string;
  score: number;
  rule_score: number;
  ai_score: number | null;
  risk_level: RiskLevel | null;
  status: MatchStatus;
  generated_by_ai: boolean;
  breakdown: { factors: MatchFactor[]; semantic_similarity: number | null };
  explanation: MatchExplanation | null;
  /** Language the AI explanation is written in (null until explained). */
  explanation_language: Language | null;
  generated_at: string;
  opportunity: OpportunityListItem;
}

export interface MatchExplanation {
  score: number;
  why: string[];
  relevant_requirements: string[];
  relevant_cpvs: string[];
  budget_fit: string;
  geographic_fit: string;
  deadline_fit: string;
  capability_fit: string;
  potential_problems: string[];
  missing_requirements: string[];
  risk_level: RiskLevel;
}

export interface ProjectMatchesQuery {
  page?: number;
  limit?: number;
  min_score?: number;
  status?: MatchStatus;
  active_only?: boolean;
  order_by?: "score" | "deadline" | "published_at" | "created_at";
}

/** Consultation list projection (api market/services/consultations.service.ts). */
export interface ProjectConsultation {
  id: string;
  reference_number: string | null;
  title: string;
  status: "OPEN" | "CLOSED" | "CANCELLED" | "UNKNOWN";
  authority_name: string | null;
  published_at: string | null;
  comment_deadline: string | null;
  cpv_codes: string[];
  estimated_value: number | null;
  official_url: string | null;
  source_code: string;
  retrieved_at: string;
  opportunity_id: string | null;
  authority: { id: string; name: string } | null;
}

export interface ProjectConsultationsQuery {
  page?: number;
  limit?: number;
  status?: string;
  order_by?: "published_at" | "deadline";
}

/** Project-scoped market analytics (api market/services/analytics.service.ts). */
export interface ProjectAnalyticsQuery {
  months: number;
  limit?: number;
}

export interface AnalyticsOverview {
  months: number;
  contracts: number;
  total_value: number;
  average_value: number;
  median_value: number;
  distinct_authorities: number;
  distinct_suppliers: number;
  active_opportunities: number;
  active_estimated_value: number;
  upcoming_opportunities: number;
  open_consultations: number;
  sampled: boolean;
}

export interface AnalyticsCpvRow {
  cpv_prefix: string;
  cpv_code: string | null;
  label: string;
  competitions: number;
  total_value: number;
  average_value: number;
  median_value: number;
}

export interface AnalyticsAuthorityRow {
  authority: { id: string; name: string; authority_type: string | null; region_code: string | null };
  procurements: number;
  total_spending: number;
  average_procurement: number;
  most_common_category: string | null;
}

export interface AnalyticsSupplierRow {
  supplier: { id: string; name: string };
  contracts_won: number;
  total_contract_value: number;
  average_contract: number;
  categories: string[];
  authorities_count: number;
}

export interface AnalyticsTrendRow {
  period: string;
  competitions: number;
  total_value: number;
  average_value: number;
}

/** What the user has already entered; sent to the AI so it only proposes additions. */
export interface ProjectSuggestionCurrent {
  name?: string;
  description?: string;
  goals?: string;
  semantic_criteria?: string;
  stages?: ProcurementStage[];
  keywords?: string[];
  excluded_keywords?: string[];
  cpv_codes?: string[];
  regions?: string[];
  procedure_types?: string[];
  min_budget?: number;
  max_budget?: number;
}

export interface ProjectSuggestion {
  name: string;
  description: string;
  goals: string;
  stages: ProcurementStage[];
  keywords: string[];
  excluded_keywords: string[];
  cpv_codes: string[];
  cpv_labels: Record<string, string>;
  regions: string[];
  procedure_types: string[];
  min_budget: number | null;
  max_budget: number | null;
  semantic_criteria: string;
  min_score: number;
  deadline_within_days: number;
}
