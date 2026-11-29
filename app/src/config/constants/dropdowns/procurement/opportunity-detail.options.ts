import type { ComparableCpvLevel, ComparableType, EspdAssessment, OpportunityDetailTab, PriceMethod, RequirementCategory } from "@/features/opportunities/interfaces/opportunities.interfaces";

/** Opportunity detail tabs (deep-linkable via `?tab=`). Order = tab order. */
export const OpportunityDetailTabOptions: { id: OpportunityDetailTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "requirements", label: "Requirements" },
  { id: "documents", label: "Documents" },
  { id: "history", label: "History" },
  { id: "pricing", label: "Pricing" },
  { id: "bid", label: "Bid / No-bid" },
  { id: "collaboration", label: "Collaboration" },
  { id: "proposal", label: "Proposal" },
];

/** AI requirements extraction categories (api ai-output.schemas RequirementsSchema). */
export const RequirementCategoryOptions: { id: RequirementCategory; label: string; description: string }[] = [
  { id: "technical", label: "Technical requirements", description: "Scope, specifications and functional requirements" },
  { id: "eligibility", label: "Eligibility", description: "Who may participate and exclusion grounds" },
  { id: "experience", label: "Experience", description: "Previous projects and references" },
  { id: "certifications", label: "Certifications", description: "ISO and other certificates" },
  { id: "financial", label: "Financial standing", description: "Turnover, guarantees and insurance" },
  { id: "personnel", label: "Personnel", description: "Team composition and qualifications" },
  { id: "deadlines", label: "Deadlines", description: "Submission, clarification and delivery dates" },
  { id: "evaluation_criteria", label: "Evaluation criteria", description: "How offers are scored" },
  { id: "submission_documents", label: "Submission documents", description: "Documents to include in the offer" },
];

export const EspdAssessmentOptions: { id: EspdAssessment; label: string }[] = [
  { id: "yes", label: "ESPD likely required" },
  { id: "no", label: "ESPD likely not required" },
  { id: "unknown", label: "Not determinable from documents" },
];

/** Procurement document types (api ProcurementDocument.document_type / DocumentAnalysisSchema). */
export const ProcurementDocumentTypeOptions: { id: string; label: string }[] = [
  { id: "NOTICE", label: "Notice" },
  { id: "SPECIFICATIONS", label: "Specifications" },
  { id: "INVITATION", label: "Invitation" },
  { id: "AWARD_DECISION", label: "Award decision" },
  { id: "CONTRACT", label: "Contract" },
  { id: "CLARIFICATION", label: "Clarification" },
  { id: "OTHER", label: "Other" },
];

export const PriceMethodOptions: { id: PriceMethod; label: string; description: string }[] = [
  { id: "budget_ratio", label: "Budget ratio", description: "Typical award-to-budget ratio of comparable contracts applied to this budget" },
  { id: "comparable_median", label: "Comparable median", description: "Median value of comparable contracts" },
  { id: "insufficient_data", label: "Insufficient data", description: "Too few comparable contracts to recommend a price" },
];

export const ComparableCpvLevelOptions: { id: ComparableCpvLevel; label: string }[] = [
  { id: "exact", label: "Same CPV" },
  { id: "group", label: "Same CPV group (5 digits)" },
  { id: "division", label: "Same CPV division (2 digits)" },
];

export const ComparableTypeOptions: { id: ComparableType; label: string }[] = [
  { id: "contract", label: "Contract" },
  { id: "award", label: "Award" },
];

/** Look-back window for comparable historical competitions. */
export const HistoryWindowOptions: { id: string; label: string }[] = [
  { id: "12", label: "Last 12 months" },
  { id: "24", label: "Last 24 months" },
  { id: "36", label: "Last 36 months" },
  { id: "60", label: "Last 5 years" },
  { id: "0", label: "All time" },
];

export const BidContextLabelOptions: { id: string; label: string }[] = [
  { id: "comparables", label: "Comparable contracts" },
  { id: "distinct_winners", label: "Distinct winning suppliers" },
  { id: "avg_bids", label: "Average bids submitted" },
  { id: "days_left", label: "Days until deadline" },
  { id: "match_score", label: "Platform match score" },
];

/** Sections of an AI document analysis (api DocumentAnalysisSchema). */
export const DocumentAnalysisSectionOptions: { id: "requirements" | "deadlines" | "eligibility" | "technical_specifications" | "financial_conditions" | "evaluation_criteria"; label: string }[] = [
  { id: "requirements", label: "Requirements" },
  { id: "deadlines", label: "Deadlines" },
  { id: "eligibility", label: "Eligibility" },
  { id: "technical_specifications", label: "Technical specifications" },
  { id: "financial_conditions", label: "Financial conditions" },
  { id: "evaluation_criteria", label: "Evaluation criteria" },
];
