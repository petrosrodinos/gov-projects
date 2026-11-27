import { Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { daysUntil, formatDateTime } from "@/lib/format";
import { DataUnavailable } from "@/components/ui/data-unavailable";

interface DeadlineIndicatorProps {
  deadline: string | null | undefined;
  /** When true the procedure is closed: date is struck through. */
  closed?: boolean;
  compact?: boolean;
  className?: string;
}

/** Clock + date + relative time, coloured by urgency (>14d muted, 7–14 warning, <7 danger). */
export function DeadlineIndicator({ deadline, closed, compact, className }: DeadlineIndicatorProps) {
  if (!deadline) return <DataUnavailable className={className} />;
  const days = daysUntil(deadline)!;
  const passed = days < 0 || closed;
  const tone = passed ? "text-muted-foreground" : days < 7 ? "text-danger" : days <= 14 ? "text-warning" : "text-muted-foreground";
  const relative = passed ? "closed" : days === 0 ? "today" : days === 1 ? "in 1 day" : `in ${days} days`;
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[13px] font-medium tabular-nums", tone, className)} title={formatDateTime(deadline) ?? undefined}>
      <Clock className="size-3.5 shrink-0" aria-hidden />
      <span className={cn(passed && "line-through")}>{compact ? formatDateTime(deadline)?.slice(0, 10) : formatDateTime(deadline)}</span>
      <span className="whitespace-nowrap">· {relative}</span>
    </span>
  );
}
