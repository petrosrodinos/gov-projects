import { cn } from "@/lib/utils";
import { BidDecisionFormOptions } from "@/config/constants/dropdowns/procurement/workflow-form.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";

const TONE: Record<string, string> = {
  BID: "text-success bg-success/12",
  REVIEW: "text-warning bg-warning/12",
  NO_BID: "text-danger bg-danger/12",
};

/** BID / REVIEW / NO BID — square-ish to differ from status pills. */
export function DecisionBadge({ decision, className }: { decision: string | null | undefined; className?: string }) {
  if (!decision) return null;
  return <span className={cn("text-overline inline-flex items-center rounded-sm px-2 py-1", TONE[decision] ?? "bg-muted text-muted-foreground", className)}>{getDropdownOptionLabel(BidDecisionFormOptions, decision)}</span>;
}
