import { cn } from "@/lib/utils";
import { SourceHealthFormOptions } from "@/config/constants/dropdowns/procurement/workflow-form.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";

const TONE: Record<string, string> = {
  ONLINE: "bg-health-online",
  DEGRADED: "bg-health-degraded",
  OFFLINE: "bg-health-offline",
  UNKNOWN: "bg-status-unknown",
};

/** 8px dot + label for source health. */
export function HealthDot({ health, className }: { health: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[13px] font-medium", className)}>
      <span className={cn("size-2 rounded-full", TONE[health] ?? TONE.UNKNOWN)} aria-hidden />
      {getDropdownOptionLabel(SourceHealthFormOptions, health)}
    </span>
  );
}
