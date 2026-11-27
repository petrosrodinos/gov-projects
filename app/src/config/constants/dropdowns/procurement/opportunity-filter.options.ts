import { ProcurementStatuses, type ProcurementStatus } from "@/features/procurement/interfaces/procurement.interfaces";

/** Default lifecycle statuses on the opportunity search (biddable + upcoming). */
export const DefaultOpportunityStatuses: ProcurementStatus[] = [ProcurementStatuses.ACTIVE, ProcurementStatuses.UPCOMING];

/** Submission deadline quick filter (days from now). */
export const DeadlineWindowFilterOptions: { id: string; label: string }[] = [
  { id: "all", label: "Any deadline" },
  { id: "7", label: "Next 7 days" },
  { id: "14", label: "Next 14 days" },
  { id: "30", label: "Next 30 days" },
  { id: "60", label: "Next 60 days" },
];

/** Labels for applied-filter chips and saved-search query summaries. */
export const OpportunityFilterLabelOptions: { id: string; label: string }[] = [
  { id: "q", label: "Search" },
  { id: "status", label: "Status" },
  { id: "project_id", label: "Project" },
  { id: "cpv", label: "CPV" },
  { id: "region", label: "Region" },
  { id: "min_budget", label: "Budget ≥" },
  { id: "max_budget", label: "Budget ≤" },
  { id: "deadline", label: "Deadline" },
  { id: "saved", label: "Saved only" },
  { id: "assigned_to_me", label: "Assigned to me" },
  { id: "biddable", label: "Biddable only" },
  { id: "filter", label: "Advanced conditions" },
  { id: "order_by", label: "Sort" },
  { id: "authority_id", label: "Authority" },
  { id: "supplier_id", label: "Supplier" },
  { id: "min_value", label: "Value ≥" },
  { id: "max_value", label: "Value ≤" },
  { id: "date_from", label: "From" },
  { id: "date_to", label: "To" },
  { id: "procedure_type", label: "Procedure" },
  { id: "contract_type", label: "Contract type" },
];

export const OpportunityViewOptions: { id: "cards" | "table"; label: string }[] = [
  { id: "cards", label: "Cards" },
  { id: "table", label: "Table" },
];

export const ConsultationSortOptions: { id: string; label: string }[] = [
  { id: "published_at", label: "Newest" },
  { id: "deadline", label: "Comment deadline" },
];
