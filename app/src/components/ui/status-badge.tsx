import { cn } from "@/lib/utils";
import { getProcurementStatusLabel } from "@/config/constants/dropdowns/procurement/procurement-status-form.options";
import type { ProcurementStatus } from "@/features/procurement/interfaces/procurement.interfaces";

/** Status colour map (visual only — labels come from dropdown vocabulary). */
const STATUS_TONE: Record<string, string> = {
  UPCOMING: "text-status-upcoming bg-status-upcoming/12",
  OPEN: "text-status-upcoming bg-status-upcoming/12",
  ACTIVE: "text-status-active bg-status-active/12",
  CLOSED: "text-status-closed bg-status-closed/12",
  AWARDED: "text-status-awarded bg-status-awarded/12",
  CONTRACTED: "text-status-contracted bg-status-contracted/12",
  PAID: "text-status-paid bg-status-paid/12",
  HISTORICAL: "text-status-historical bg-status-historical/12",
  CANCELLED: "text-status-cancelled bg-status-cancelled/12",
  UNKNOWN: "text-status-unknown bg-status-unknown/15",
};

interface StatusBadgeProps {
  status: ProcurementStatus | string;
  /** Override label (e.g. consultation statuses). */
  label?: string;
  className?: string;
}

/** Lifecycle status pill: dot + text label, never colour alone (DESIGN.MD status-badge). */
export function StatusBadge({ status, label, className }: StatusBadgeProps) {
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-[3px] text-xs font-medium leading-none whitespace-nowrap", STATUS_TONE[status] ?? STATUS_TONE.UNKNOWN, className)}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {label ?? getProcurementStatusLabel(status)}
    </span>
  );
}
