import { ProposalStatuses, type ProposalStatus } from "@/features/proposals/interfaces/proposals.interfaces";

export const ProposalStatusFormOptions: { id: ProposalStatus; label: string }[] = [
  { id: ProposalStatuses.DRAFT, label: "Draft" },
  { id: ProposalStatuses.IN_REVIEW, label: "In review" },
  { id: ProposalStatuses.APPROVED, label: "Approved" },
  { id: ProposalStatuses.SUBMITTED, label: "Submitted" },
  { id: ProposalStatuses.ARCHIVED, label: "Archived" },
];

export const ProposalStatusFilterOptions: { id: ProposalStatus | "all"; label: string }[] = [{ id: "all", label: "All statuses" }, ...ProposalStatusFormOptions];

export const ProposalStatusDescriptionOptions: Record<ProposalStatus, string> = {
  DRAFT: "Being written — editable by members",
  IN_REVIEW: "Ready for internal review",
  APPROVED: "Approved internally by an admin",
  SUBMITTED: "Submitted to the authority — read-only",
  ARCHIVED: "Archived — read-only",
};

export const getProposalStatusLabel = (status: ProposalStatus | string) => ProposalStatusFormOptions.find((o) => o.id === status)?.label ?? status;
