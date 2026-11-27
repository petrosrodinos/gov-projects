import type { FC } from "react";
import { AiUsageStatusOptions } from "@/config/constants/dropdowns/ai-usage/ai-usage-status.options";
import type { AiUsageStatus } from "@/features/ai-usage/interfaces/ai-usage.interfaces";
import { cn } from "@/lib/utils";

const TONE: Record<AiUsageStatus, string> = {
  success: "text-success bg-success-soft",
  cached: "text-ai bg-ai-soft",
  failed: "text-danger bg-danger-soft",
  blocked: "text-warning bg-warning-soft",
};

/** AI call outcome pill: dot + label, never colour alone. The tooltip explains billing impact. */
export const AiUsageStatusBadge: FC<{ status: AiUsageStatus; className?: string }> = ({ status, className }) => {
  const option = AiUsageStatusOptions.find((o) => o.id === status);
  return (
    <span title={option?.description} className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-[3px] text-xs font-medium leading-none whitespace-nowrap", TONE[status], className)}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {option?.label ?? status}
    </span>
  );
};
