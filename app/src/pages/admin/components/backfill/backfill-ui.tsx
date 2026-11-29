import type { FC } from "react";
import { cn } from "@/lib/utils";
import { BACKFILL_RELINK_PHASE, BackfillStatuses, type BackfillDatasetState, type BackfillStatus } from "@/features/admin/interfaces/backfill.interfaces";

export const DATASET_LABELS: Record<string, { label: string; hint: string }> = {
  notice: { label: "Tenders", hint: "Notices (PROC)" },
  request: { label: "Requests", hint: "Approved requests (REQ)" },
  auction: { label: "Awards", hint: "Award decisions (AWRD)" },
  contract: { label: "Contracts", hint: "Signed contracts (SYMV)" },
  payment: { label: "Payments", hint: "Payment orders (PAY)" },
  [BACKFILL_RELINK_PHASE]: { label: "Link to tenders", hint: "Attach stored awards and contracts to their tender" },
};

export const datasetLabel = (dataset: string) => DATASET_LABELS[dataset]?.label ?? dataset;

const STATUS_STYLE: Record<BackfillStatus, { label: string; tone: string; pulse?: boolean }> = {
  PENDING: { label: "Not started", tone: "text-muted-foreground bg-muted" },
  RUNNING: { label: "Running", tone: "text-info bg-info/12", pulse: true },
  PAUSED: { label: "Paused", tone: "text-warning bg-warning/12" },
  COMPLETED: { label: "Completed", tone: "text-success bg-success/12" },
  FAILED: { label: "Failed", tone: "text-danger bg-danger/12" },
  CANCELLED: { label: "Cancelled", tone: "text-muted-foreground bg-muted" },
};

export const BackfillStatusBadge: FC<{ status: BackfillStatus; className?: string }> = ({ status, className }) => {
  const s = STATUS_STYLE[status];
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-[3px] text-xs font-medium leading-none whitespace-nowrap", s.tone, className)}>
      <span className={cn("size-1.5 rounded-full bg-current", s.pulse && "animate-pulse")} aria-hidden />
      {s.label}
    </span>
  );
};

/** 0–100 progress of one dataset (relink uses scanned rows against the orphan count measured when it started). */
export const datasetPercent = (d: Pick<BackfillDatasetState, "status" | "total_days" | "days_done" | "days_failed">) => {
  if (d.status === BackfillStatuses.COMPLETED) return 100;
  if (d.total_days <= 0) return 0;
  return Math.min(100, Math.round(((d.days_done + d.days_failed) / d.total_days) * 100));
};

/** Overall percent across the datasets of a run, weighted equally by dataset. */
export const runPercent = (datasets: BackfillDatasetState[]) => {
  if (!datasets.length) return 0;
  return Math.round(datasets.reduce((sum, d) => sum + datasetPercent(d), 0) / datasets.length);
};

/** Human duration like "3h 20m" for ETA/elapsed labels. */
export const humanDuration = (ms: number) => {
  if (!Number.isFinite(ms) || ms <= 0) return "—";
  const minutes = Math.round(ms / 60_000);
  if (minutes < 1) return "< 1m";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h ${minutes % 60}m`;
  return `${Math.floor(hours / 24)}d ${hours % 24}h`;
};

/** Days per hour and remaining time for a dataset still being imported. */
export const datasetPace = (d: BackfillDatasetState, now = Date.now()) => {
  if (!d.started_at || d.days_done <= 0 || d.dataset === BACKFILL_RELINK_PHASE) return null;
  const elapsed = (d.status === BackfillStatuses.COMPLETED && d.finished_at ? new Date(d.finished_at).getTime() : now) - new Date(d.started_at).getTime();
  if (elapsed <= 0) return null;
  const perHour = (d.days_done / elapsed) * 3_600_000;
  const remaining = Math.max(0, d.total_days - d.days_done - d.days_failed);
  return { perHour, etaMs: perHour > 0 ? (remaining / perHour) * 3_600_000 : null };
};
