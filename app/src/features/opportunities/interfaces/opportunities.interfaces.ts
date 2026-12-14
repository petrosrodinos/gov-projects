import type {
  AuthorityRef,
  BidDecision,
  ConsultationStatus,
  ContractType,
  DocumentTextStatus,
  MatchFactor,
  MatchStatus,
  OpportunityListItem,
  Paginated,
  ProcedureType,
  ProcurementStage,
  ProcurementStatus,
  ProjectRef,
  RiskLevel,
  UserRef,
  WorkflowStatus,
} from "@/features/procurement/interfaces/procurement.interfaces";
import type { Language } from "@/features/user/interfaces/user.interface";

export type { OpportunityListItem, Paginated };

export const OpportunityDetailTabs = {
  OVERVIEW: "overview",
  REQUIREMENTS: "requirements",
  DOCUMENTS: "documents",
  HISTORY: "history",
  PRICING: "pricing",
  BID: "bid",
  COLLABORATION: "collaboration",
  PROPOSAL: "proposal",
} as const;
export type OpportunityDetailTab = (typeof OpportunityDetailTabs)[keyof typeof OpportunityDetailTabs];

export const CommentKinds = { COMMENT: "COMMENT", NOTE: "NOTE" } as const;
export type CommentKind = (typeof CommentKinds)[keyof typeof CommentKinds];

export type OpportunitySortKey = "published_at" | "deadline" | "value" | "score" | "relevance";

/** GET /opportunities query (api OpportunityQuerySchema). Arrays are sent as CSV. */
export interface OpportunityQuery {
  page?: number;
  limit?: number;
  q?: string;
  status?: string[];
  stage?: string[];
  procedure_type?: string[];
  contract_type?: string[];
  cpv?: string[];
  region?: string[];
  authority_id?: string[];
  min_budget?: number;
  max_budget?: number;
  deadline_from?: string;
  deadline_to?: string;
  published_from?: string;
  published_to?: string;
  project_id?: string;
  min_score?: number;
  saved?: boolean;
  assigned_to_me?: boolean;
  workflow_status?: string[];
  biddable?: boolean;
  /** JSON-encoded FilterGroup. */
  filter?: string;
  order_by?: OpportunitySortKey;
  order_direction?: "asc" | "desc";
}

export interface SourceRecordRef {
  id: string;
  dataset: string;
  source_record_id: string;
  source_url: string | null;
  retrieved_at: string;
  published_at: string | null;
  source: { code: string; name: string };
}

export interface OpportunityDocumentRef {
  id: string;
  name: string;
  document_type: string | null;
  source_url: string;
  published_at: string | null;
  retrieved_at: string;
  source_code: string;
  text_status: DocumentTextStatus;
  page_count: number | null;
}

export interface SupplierRef {
  id: string;
  name: string;
}

export interface LinkedConsultation {
  id: string;
  title: string;
  status: ConsultationStatus;
  published_at: string | null;
  comment_deadline: string | null;
  official_url: string | null;
}

export interface LinkedAward {
  id: string;
  reference_number: string;
  award_value: number | null;
  award_date: string | null;
  official_url: string | null;
  suppliers: { supplier: SupplierRef }[];
}

export interface LinkedContract {
  id: string;
  reference_number: string;
  contract_value: number | null;
  signed_date: string | null;
  end_date: string | null;
  bids_submitted: number | null;
  official_url: string | null;
  suppliers: { supplier: SupplierRef }[];
}

export interface OpportunityTracking {
  id: string;
  organization_id: string;
  opportunity_id: string;
  workflow_status: WorkflowStatus;
  assignee_id: string | null;
  assignee: UserRef | null;
  bid_decision: BidDecision | null;
  decided_by_id: string | null;
  decided_at: string | null;
  decision_note: string | null;
  updated_at: string;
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

export interface OpportunityMatchDetail {
  id: string;
  project_id: string;
  score: number;
  rule_score: number;
  ai_score: number | null;
  breakdown: { factors?: MatchFactor[]; semantic_similarity?: number | null } | null;
  explanation: MatchExplanation | null;
  /** Language the AI explanation is written in (null until explained). */
  explanation_language: Language | null;
  risk_level: RiskLevel | null;
  status: MatchStatus;
  generated_by_ai: boolean;
  model: string | null;
  generated_at: string;
  project: ProjectRef;
}

export interface SourcedItem {
  text: string;
  source: string | null;
}

export interface OpportunitySummary {
  summary: string;
  key_points: string[];
  important_requirements: string[];
  risks: string[];
  recommended_next_actions: string[];
  data_gaps: string[];
  documents_used?: number;
}

export type RequirementCategory = "technical" | "eligibility" | "experience" | "certifications" | "financial" | "personnel" | "deadlines" | "evaluation_criteria" | "submission_documents";
export type EspdAssessment = "yes" | "no" | "unknown";

export type Requirements = Record<RequirementCategory, SourcedItem[]> & {
  espd_required: EspdAssessment;
  coverage_note: string;
  documents_used?: number;
};

export interface OpportunityAnalysis<T> {
  id: string;
  opportunity_id: string;
  kind: "SUMMARY" | "REQUIREMENTS";
  language: Language;
  content: T;
  model: string;
  prompt_version: string;
  source_data_version: string;
  generated_at: string;
  is_stale: boolean;
}

export interface BidFactor {
  key: string;
  label: string;
  score: number;
  assessment: string;
}

export interface BidAnalysis {
  id: string;
  language: Language;
  organization_id: string;
  opportunity_id: string;
  project_id: string | null;
  created_by_id: string;
  decision: BidDecision;
  score: number;
  factors: { items: BidFactor[]; context?: Record<string, number | null> } | BidFactor[];
  strengths: string[];
  risks: string[];
  recommendation: string;
  generated_by_ai: boolean;
  model: string;
  source_data_version: string;
  generated_at: string;
  created_by?: UserRef;
}

export type ComparableType = "contract" | "award";
export type ComparableCpvLevel = "exact" | "group" | "division";
export type PriceMethod = "budget_ratio" | "comparable_median" | "insufficient_data";

export interface PriceComparable {
  id: string;
  type: ComparableType;
  reference_number: string;
  title: string;
  value: number;
  budget: number | null;
  date: string | null;
  authority: string | null;
  suppliers: string[];
  similarity: number;
  reasons: string[];
  official_url: string | null;
}

export interface PriceCriteria {
  months: number;
  cpv_level: ComparableCpvLevel;
  same_authority_type: boolean;
  value_band: [number, number] | null;
  sources: string[];
  method?: PriceMethod;
  ratio_p25?: number | null;
  ratio_p75?: number | null;
}

export interface PriceAnalysis {
  id: string;
  language: Language;
  organization_id: string;
  opportunity_id: string;
  created_by_id: string;
  estimated_budget: number | null;
  comparable_count: number;
  comparables: PriceComparable[];
  criteria: PriceCriteria;
  average: number | null;
  median: number | null;
  p25: number | null;
  p75: number | null;
  minimum: number | null;
  maximum: number | null;
  award_to_budget_ratio: number | null;
  recommended_price: number | null;
  range_low: number | null;
  range_high: number | null;
  confidence: number | null;
  reasoning: string;
  override_price: number | null;
  override_reason: string | null;
  overridden_by_id: string | null;
  overridden_at: string | null;
  generated_by_ai: boolean;
  model: string | null;
  source_data_version: string;
  generated_at: string;
}

export interface ProposalRef {
  id: string;
  title: string;
  status: string;
  current_version: number;
  updated_at: string;
}

export interface CpvDescription {
  code: string;
  description_el: string;
  description_en: string | null;
  parent_code: string | null;
}

/** GET /opportunities/:id */
export interface EsidisSubmission {
  system: "ESIDIS_SERVICES" | "ESIDIS_WORKS";
  /** ΕΣΗΔΗΣ Α/Α to search for after logging in. */
  system_number: string | null;
  submission_url: string;
  public_url: string | null;
}

export interface OpportunityDetail {
  id: string;
  /** Whether the organization saved this opportunity. */
  is_saved: boolean;
  title: string;
  description: string | null;
  status: ProcurementStatus;
  stage: ProcurementStage;
  procedure_type: ProcedureType;
  procedure_type_raw: string | null;
  contract_type: ContractType;
  contract_type_raw: string | null;
  notice_type: string | null;
  legal_context: string | null;
  award_criteria: string | null;
  reference_number: string | null;
  procedure_number: string | null;
  platform: string | null;
  estimated_value: number | null;
  estimated_value_with_vat: number | null;
  currency: string;
  award_value: number | null;
  published_at: string | null;
  submission_deadline: string | null;
  award_date: string | null;
  contract_date: string | null;
  cancelled_at: string | null;
  region_code: string | null;
  city: string | null;
  cpv_codes: string[];
  main_cpv: string | null;
  duration_value: number | null;
  duration_unit: string | null;
  requires_espd: boolean | null;
  official_url: string | null;
  primary_source_code: string;
  source_record_id: string;
  retrieved_at: string;
  source_updated_at: string | null;
  content_hash: string;
  authority: (AuthorityRef & { region_code?: string | null; city?: string | null }) | null;
  source_records: SourceRecordRef[];
  documents: OpportunityDocumentRef[];
  consultations: LinkedConsultation[];
  awards: LinkedAward[];
  contracts: LinkedContract[];
  matches: OpportunityMatchDetail[];
  proposals: ProposalRef[];
  cpvs: CpvDescription[];
  tracking: OpportunityTracking | null;
  /** Shared AI analyses, one per language (null when not generated in that language yet). */
  analysis: { summary: Record<Language, OpportunityAnalysis<OpportunitySummary> | null>; requirements: Record<Language, OpportunityAnalysis<Requirements> | null> };
  bid_analysis: BidAnalysis | null;
  price_analysis: PriceAnalysis | null;
  is_biddable: boolean;
  /** Negotiated without prior publication: active, but only invited suppliers can bid. */
  invitation_only: boolean;
  /** Where suppliers submit on ΕΣΗΔΗΣ; null when the tender is not run on ΕΣΗΔΗΣ (or the platform is unknown). */
  esidis: EsidisSubmission | null;
  _count: { comments: number; tasks: number };
}

export interface ComparableRecord {
  id: string;
  type: ComparableType;
  reference_number: string;
  title: string;
  value: number;
  budget: number | null;
  date: string | null;
  authority_id: string | null;
  authority_name: string | null;
  authority_type: string | null;
  procedure_type: ProcedureType;
  cpv_codes: string[];
  suppliers: SupplierRef[];
  similarity: number;
  reasons: string[];
  official_url: string | null;
}

export interface ComparableStats {
  count: number;
  average: number | null;
  median: number | null;
  p25: number | null;
  p75: number | null;
  minimum: number | null;
  maximum: number | null;
  award_to_budget_ratio: number | null;
  below_budget_share: number | null;
}

/** GET /opportunities/:id/history */
export interface OpportunityHistory {
  records: ComparableRecord[];
  criteria: PriceCriteria;
  stats: ComparableStats;
  top_suppliers: { id: string; name: string; wins: number; total: number }[];
}

/** GET /opportunities/:id/espd */
export interface EspdGuidance {
  indicator: boolean | null;
  indicator_basis: string;
  ai_assessment: EspdAssessment | null;
  checklist: SourcedItem[];
  official_service_url: string;
  disclaimer: string;
}

export interface ActivityEntry {
  id: string;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  user: UserRef | null;
}

export interface DocumentAnalysisContent {
  document_type: string;
  summary: string;
  requirements: SourcedItem[];
  deadlines: SourcedItem[];
  eligibility: SourcedItem[];
  technical_specifications: SourcedItem[];
  financial_conditions: SourcedItem[];
  evaluation_criteria: SourcedItem[];
  risks: string[];
  clarification_questions: string[];
}

export interface DocumentAnalysis {
  id: string;
  document_id: string;
  language: Language;
  content: DocumentAnalysisContent;
  model: string;
  prompt_version: string;
  generated_at: string;
}

/** GET /opportunities/:id/documents */
export interface OpportunityDocument {
  id: string;
  name: string;
  document_type: string | null;
  source_url: string;
  source_code: string;
  published_at: string | null;
  retrieved_at: string;
  text_status: DocumentTextStatus;
  text_error: string | null;
  page_count: number | null;
  size_bytes: number | null;
  analyses: DocumentAnalysis[];
}

export interface DocumentAnswer {
  answer: string;
  references: { page: number | null; quote: string }[];
  found_in_document: boolean;
  generated_by_ai: boolean;
  language: Language;
  model?: string;
  generated_at?: string;
  documents?: string[];
}

export interface OpportunityComment {
  id: string;
  organization_id: string;
  opportunity_id: string;
  author_id: string;
  kind: CommentKind;
  body: string;
  mentions: string[];
  created_at: string;
  updated_at: string;
  author: UserRef;
}

export interface CreateCommentDto {
  body: string;
  kind?: CommentKind;
  mentions?: string[];
}

export interface UpdateTrackingDto {
  workflow_status?: WorkflowStatus;
  assignee_id?: string | null;
}

export interface BidDecisionDto {
  decision: BidDecision;
  note?: string;
}

export interface PriceOverrideDto {
  price: number | null;
  reason?: string;
}

export interface CreateProposalForOpportunityDto {
  opportunity_id: string;
  project_id?: string;
  title?: string;
  generate: boolean;
  /** Language the AI draft is written in (defaults to the user's preference). */
  language?: Language;
}
