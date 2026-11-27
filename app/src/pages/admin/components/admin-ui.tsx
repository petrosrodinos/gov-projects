import type { FC, ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SyncStatusFormOptions } from "@/config/constants/dropdowns/jobs/task-form.options";
import { SystemCheckStatusFormOptions } from "@/config/constants/dropdowns/admin/system-check-status-form.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { cn } from "@/lib/utils";
import { prettyJson, isEmptyJson } from "@/pages/admin/utils/admin-format.utils";

/** Card that hosts a table; wide tables scroll horizontally inside it (DESIGN.MD responsive). */
export const TableCard: FC<{ title?: ReactNode; description?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; footer?: ReactNode }> = ({ title, description, actions, children, className, footer }) => (
  <section className={cn("min-w-0 overflow-hidden rounded-lg border border-border bg-card", className)}>
    {(title || actions) && (
      <header className="flex flex-wrap items-start justify-between gap-2 border-b border-border px-5 py-4">
        <div className="min-w-0">
          {title && <h2 className="text-card-title text-foreground">{title}</h2>}
          {description && <p className="text-caption text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
    )}
    <div className="overflow-x-auto">{children}</div>
    {footer && <div className="border-t border-border px-5 py-3">{footer}</div>}
  </section>
);

/** Error state with retry for failed queries. */
export const QueryError: FC<{ message?: string; onRetry?: () => void; className?: string }> = ({ message, onRetry, className }) => (
  <div className={cn("rounded-lg border border-border bg-card", className)}>
    <EmptyState
      icon={AlertTriangle}
      title="Could not load data"
      description={message ?? "Something went wrong while contacting the API."}
      action={
        onRetry && (
          <Button variant="outline" size="sm" onClick={onRetry}>
            <RotateCcw /> Retry
          </Button>
        )
      }
    />
  </div>
);

const SYNC_TONE: Record<string, string> = {
  SUCCEEDED: "text-success bg-success/12",
  PARTIAL: "text-warning bg-warning/12",
  FAILED: "text-danger bg-danger/12",
  RUNNING: "text-info bg-info/12",
  QUEUED: "text-info bg-info/12",
};

/** Sync job status pill (dot + label). */
export const SyncStatusBadge: FC<{ status: string; className?: string }> = ({ status, className }) => (
  <span className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-[3px] text-xs font-medium leading-none whitespace-nowrap", SYNC_TONE[status] ?? "text-muted-foreground bg-muted", className)}>
    <span className={cn("size-1.5 rounded-full bg-current", status === "RUNNING" && "animate-pulse")} aria-hidden />
    {getDropdownOptionLabel(SyncStatusFormOptions, status)}
  </span>
);

/** OK / DOWN indicator for infrastructure checks. */
export const SystemCheckDot: FC<{ status: string; className?: string }> = ({ status, className }) => (
  <span className={cn("inline-flex items-center gap-1.5 text-[13px] font-medium", className)}>
    <span className={cn("size-2 rounded-full", status === "OK" ? "bg-health-online" : "bg-health-offline")} aria-hidden />
    {getDropdownOptionLabel(SystemCheckStatusFormOptions, status)}
  </span>
);

/** Read-only JSON inspector block. */
export const JsonBlock: FC<{ value: unknown; emptyLabel?: string; className?: string }> = ({ value, emptyLabel = "No data", className }) =>
  isEmptyJson(value) ? (
    <p className="text-caption italic text-muted-foreground">{emptyLabel}</p>
  ) : (
    <pre className={cn("max-h-80 overflow-auto rounded-md border border-border bg-surface-soft p-3 font-mono text-[12px] leading-relaxed whitespace-pre-wrap break-all text-foreground", className)}>{prettyJson(value)}</pre>
  );

/** Label/value row used in detail panels and stat lists. */
export const DetailRow: FC<{ label: ReactNode; children: ReactNode; numeric?: boolean; className?: string }> = ({ label, children, numeric, className }) => (
  <div className={cn("flex items-start justify-between gap-4 py-1.5 text-[13px]", className)}>
    <dt className="shrink-0 text-muted-foreground">{label}</dt>
    <dd className={cn("min-w-0 text-right font-medium text-foreground break-words", numeric && "tabular-nums")}>{children}</dd>
  </div>
);

/** Muted placeholder for "never happened" timestamps — distinct from missing official data. */
export const Never: FC<{ label?: string }> = ({ label = "Never" }) => <span className="text-muted-foreground italic">{label}</span>;
