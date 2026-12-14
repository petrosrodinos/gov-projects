/** Shared procurement enums mirroring the API (generated/prisma). */

export const ProcurementStatuses = {
  UPCOMING: "UPCOMING",
  ACTIVE: "ACTIVE",
  CLOSED: "CLOSED",
  AWARDED: "AWARDED",
  CONTRACTED: "CONTRACTED",
  PAID: "PAID",
  CANCELLED: "CANCELLED",
  HISTORICAL: "HISTORICAL",
  UNKNOWN: "UNKNOWN",
} as const;
export type ProcurementStatus = (typeof ProcurementStatuses)[keyof typeof ProcurementStatuses];

export const ProcurementStages = {
  CONSULTATION: "CONSULTATION",
  REQUEST: "REQUEST",
  TENDER: "TENDER",
  AWARD: "AWARD",
  CONTRACT: "CONTRACT",
  PAYMENT: "PAYMENT",
} as const;
export type ProcurementStage = (typeof ProcurementStages)[keyof typeof ProcurementStages];

export const ProcedureTypes = {
  OPEN: "OPEN",
  RESTRICTED: "RESTRICTED",
  NEGOTIATED: "NEGOTIATED",
  DIRECT_AWARD: "DIRECT_AWARD",
  COMPETITIVE_DIALOGUE: "COMPETITIVE_DIALOGUE",
  INNOVATION_PARTNERSHIP: "INNOVATION_PARTNERSHIP",
  OTHER: "OTHER",
  UNKNOWN: "UNKNOWN",
} as const;
export type ProcedureType = (typeof ProcedureTypes)[keyof typeof ProcedureTypes];

export const ContractTypes = {
  SUPPLIES: "SUPPLIES",
  SERVICES: "SERVICES",
  WORKS: "WORKS",
  STUDIES: "STUDIES",
  MIXED: "MIXED",
  OTHER: "OTHER",
  UNKNOWN: "UNKNOWN",
} as const;
export type ContractType = (typeof ContractTypes)[keyof typeof ContractTypes];

export const ConsultationStatuses = { OPEN: "OPEN", CLOSED: "CLOSED", CANCELLED: "CANCELLED", UNKNOWN: "UNKNOWN" } as const;
export type ConsultationStatus = (typeof ConsultationStatuses)[keyof typeof ConsultationStatuses];

export const WorkflowStatuses = {
  NEW: "NEW",
  REVIEWING: "REVIEWING",
  QUALIFIED: "QUALIFIED",
  BID: "BID",
  NO_BID: "NO_BID",
  PROPOSAL: "PROPOSAL",
  SUBMITTED: "SUBMITTED",
  WON: "WON",
  LOST: "LOST",
} as const;
export type WorkflowStatus = (typeof WorkflowStatuses)[keyof typeof WorkflowStatuses];

export const BidDecisions = { BID: "BID", NO_BID: "NO_BID", REVIEW: "REVIEW" } as const;
export type BidDecision = (typeof BidDecisions)[keyof typeof BidDecisions];

export const MatchStatuses = { NEW: "NEW", SEEN: "SEEN", DISMISSED: "DISMISSED" } as const;
export type MatchStatus = (typeof MatchStatuses)[keyof typeof MatchStatuses];

export const RiskLevels = { LOW: "LOW", MEDIUM: "MEDIUM", HIGH: "HIGH" } as const;
export type RiskLevel = (typeof RiskLevels)[keyof typeof RiskLevels];

export const SourceHealths = { ONLINE: "ONLINE", DEGRADED: "DEGRADED", OFFLINE: "OFFLINE", UNKNOWN: "UNKNOWN" } as const;
export type SourceHealth = (typeof SourceHealths)[keyof typeof SourceHealths];

export const DocumentTextStatuses = { PENDING: "PENDING", PROCESSING: "PROCESSING", EXTRACTED: "EXTRACTED", FAILED: "FAILED", UNSUPPORTED: "UNSUPPORTED" } as const;
export type DocumentTextStatus = (typeof DocumentTextStatuses)[keyof typeof DocumentTextStatuses];

export interface AuthorityRef {
  id: string;
  name: string;
  authority_type?: string | null;
}

export interface UserRef {
  id: string;
  full_name: string | null;
  email: string;
}

export interface ProjectRef {
  id: string;
  name: string;
  color?: string | null;
}

/** Opportunity list projection (see api opportunity.selects.ts). */
export interface OpportunityListItem {
  id: string;
  /** Whether the organization saved this opportunity. */
  is_saved: boolean;
  title: string;
  status: ProcurementStatus;
  stage: ProcurementStage;
  procedure_type: ProcedureType;
  /** Negotiated without prior publication: active, but only invited suppliers can bid. */
  invitation_only: boolean;
  contract_type: ContractType;
  estimated_value: number | null;
  estimated_value_with_vat: number | null;
  award_value: number | null;
  currency: string;
  published_at: string | null;
  submission_deadline: string | null;
  region_code: string | null;
  city: string | null;
  cpv_codes: string[];
  main_cpv: string | null;
  primary_source_code: string;
  reference_number: string | null;
  official_url: string | null;
  retrieved_at: string;
  authority: AuthorityRef | null;
  tracking: { workflow_status: WorkflowStatus; bid_decision: BidDecision | null; assignee: UserRef | null } | null;
  match: { id: string; score: number; risk_level: RiskLevel | null; generated_by_ai: boolean; project: ProjectRef } | null;
}

export interface Paginated<T> {
  data: T[];
  pagination: { total: number; page: number; limit: number; total_pages: number; has_next: boolean; has_prev: boolean };
}

export interface CpvItem {
  code: string;
  digits: string;
  parent_code: string | null;
  level: number;
  description_el: string;
  description_en: string | null;
  child_count?: number;
}

export interface MatchFactor {
  key: string;
  label: string;
  score: number;
  max: number;
  detail: string;
}

/** Filter tree used by projects, opportunity search and saved searches. */
export interface FilterCondition {
  field: string;
  operator: string;
  value?: string | number | boolean | (string | number)[] | { from?: string | number; to?: string | number };
}
export interface FilterGroup {
  op: "AND" | "OR";
  conditions: (FilterCondition | FilterGroup)[];
}
export const isFilterGroup = (n: FilterCondition | FilterGroup): n is FilterGroup => "conditions" in n;
