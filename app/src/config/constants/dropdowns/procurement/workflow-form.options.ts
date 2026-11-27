import {
  BidDecisions,
  MatchStatuses,
  RiskLevels,
  SourceHealths,
  WorkflowStatuses,
  DocumentTextStatuses,
  type BidDecision,
  type MatchStatus,
  type RiskLevel,
  type SourceHealth,
  type WorkflowStatus,
  type DocumentTextStatus,
} from "@/features/procurement/interfaces/procurement.interfaces";

/** Internal opportunity workflow (spec §37). Order matters — used by the stepper. */
export const WorkflowStatusFormOptions: { id: WorkflowStatus; label: string }[] = [
  { id: WorkflowStatuses.NEW, label: "New" },
  { id: WorkflowStatuses.REVIEWING, label: "Reviewing" },
  { id: WorkflowStatuses.QUALIFIED, label: "Qualified" },
  { id: WorkflowStatuses.BID, label: "Bid" },
  { id: WorkflowStatuses.NO_BID, label: "No bid" },
  { id: WorkflowStatuses.PROPOSAL, label: "Proposal" },
  { id: WorkflowStatuses.SUBMITTED, label: "Submitted" },
  { id: WorkflowStatuses.WON, label: "Won" },
  { id: WorkflowStatuses.LOST, label: "Lost" },
];
export const WorkflowStatusFilterOptions: { id: WorkflowStatus | "all"; label: string }[] = [{ id: "all", label: "Any workflow status" }, ...WorkflowStatusFormOptions];

export const BidDecisionFormOptions: { id: BidDecision; label: string }[] = [
  { id: BidDecisions.BID, label: "Bid" },
  { id: BidDecisions.REVIEW, label: "Review" },
  { id: BidDecisions.NO_BID, label: "No bid" },
];

export const MatchStatusFormOptions: { id: MatchStatus; label: string }[] = [
  { id: MatchStatuses.NEW, label: "New" },
  { id: MatchStatuses.SEEN, label: "Seen" },
  { id: MatchStatuses.DISMISSED, label: "Dismissed" },
];

export const RiskLevelFormOptions: { id: RiskLevel; label: string }[] = [
  { id: RiskLevels.LOW, label: "Low risk" },
  { id: RiskLevels.MEDIUM, label: "Medium risk" },
  { id: RiskLevels.HIGH, label: "High risk" },
];

export const SourceHealthFormOptions: { id: SourceHealth; label: string }[] = [
  { id: SourceHealths.ONLINE, label: "Online" },
  { id: SourceHealths.DEGRADED, label: "Degraded" },
  { id: SourceHealths.OFFLINE, label: "Offline" },
  { id: SourceHealths.UNKNOWN, label: "Unknown" },
];

export const DocumentTextStatusFormOptions: { id: DocumentTextStatus; label: string }[] = [
  { id: DocumentTextStatuses.PENDING, label: "Not processed" },
  { id: DocumentTextStatuses.PROCESSING, label: "Processing…" },
  { id: DocumentTextStatuses.EXTRACTED, label: "Text extracted" },
  { id: DocumentTextStatuses.FAILED, label: "Extraction failed" },
  { id: DocumentTextStatuses.UNSUPPORTED, label: "Unsupported format" },
];

export const OpportunitySortOptions: { id: string; label: string }[] = [
  { id: "published_at", label: "Newest" },
  { id: "deadline", label: "Deadline" },
  { id: "value", label: "Value" },
  { id: "score", label: "Match score" },
];
