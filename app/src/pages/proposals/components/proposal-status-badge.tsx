import type { FC } from "react";
import { cn } from "@/lib/utils";
import { getProposalStatusLabel } from "@/config/constants/dropdowns/proposals/proposal-status-form.options";
import type { ProposalStatus } from "@/features/proposals/interfaces/proposals.interfaces";

/** Visual tone only — labels come from dropdown vocabulary. Square-ish to differ from procurement status pills. */
const TONE: Record<ProposalStatus, string> = {
  DRAFT: "text-muted-foreground bg-muted",
  IN_REVIEW: "text-warning bg-warning/12",
  APPROVED: "text-success bg-success/12",
  SUBMITTED: "text-info bg-info/12",
  ARCHIVED: "text-status-historical bg-status-historical/12",
};

export const ProposalStatusBadge: FC<{ status: ProposalStatus; className?: string }> = ({ status, className }) => (
  <span className={cn("inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm px-2 py-1 text-xs font-medium leading-none", TONE[status] ?? TONE.DRAFT, className)}>
    <span className="size-1.5 rounded-full bg-current" aria-hidden />
    {getProposalStatusLabel(status)}
  </span>
);
