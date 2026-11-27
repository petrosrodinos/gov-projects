import type { FC, ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Gauge, OctagonX } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import type { AiQuotaStatus } from "@/features/ai-usage/interfaces/ai-usage.interfaces";
import { formatNumber, formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Limits follow the UTC calendar month, so period dates are shown in UTC (local time would shift the month end). */
const utcDay = (iso: string | number) => {
  const d = new Date(iso);
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
};

interface MeterProps {
  label: string;
  used: string;
  limit: string | null;
  pct: number | null;
}

const Meter: FC<MeterProps> = ({ label, used, limit, pct }) => {
  const tone = pct === null ? "bg-ai" : pct >= 100 ? "bg-danger" : pct >= 80 ? "bg-warning" : "bg-ai";
  return (
    <div className="min-w-0 space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-[13px]">
        <span className="text-muted-foreground">{label}</span>
        <span className="tabular-nums">
          <strong className="font-semibold text-foreground">{used}</strong>
          <span className="text-muted-foreground"> / {limit ?? "Unlimited"}</span>
        </span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-surface-soft"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct === null ? undefined : Math.min(100, pct)}
        aria-valuetext={limit ? `${used} of ${limit}` : `${used}, no limit`}
      >
        {pct !== null && <div className={cn("h-full rounded-full transition-all", tone)} style={{ width: `${Math.min(100, pct)}%` }} />}
      </div>
      <p className="text-caption text-muted-foreground tabular-nums">{pct === null ? "No limit set" : `${pct.toFixed(pct < 10 ? 1 : 0)}% used`}</p>
    </div>
  );
};

interface AiQuotaMeterProps {
  quota: AiQuotaStatus | null | undefined;
  loading?: boolean;
  /** e.g. an "Edit limits" button for platform admins. */
  action?: ReactNode;
  className?: string;
}

/** Month-to-date AI spend and billable calls against the organization's monthly limits. */
export const AiQuotaMeter: FC<AiQuotaMeterProps> = ({ quota, loading, action, className }) => {
  const unlimited = quota && quota.budget === null && quota.call_limit === null;
  const state = !quota ? null : quota.exceeded ? "exceeded" : quota.warning ? "warning" : "ok";
  const StateIcon = state === "exceeded" ? OctagonX : state === "warning" ? AlertTriangle : CheckCircle2;

  return (
    <section className={cn("min-w-0 rounded-lg border border-border bg-card p-5", className)} aria-label="Monthly AI limits">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-ai-soft text-ai">
            <Gauge className="size-4" aria-hidden />
          </span>
          <div>
            <h2 className="text-card-title">Monthly AI limits</h2>
            <p className="text-caption text-muted-foreground">
              {quota ? `${utcDay(quota.period_start)} – ${utcDay(new Date(quota.period_end).getTime() - 1)} (UTC) · resets ${utcDay(quota.period_end)}` : "Current calendar month"}
            </p>
          </div>
        </div>
        {action}
      </header>

      {loading || !quota ? (
        <div className="grid gap-5 sm:grid-cols-2">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2">
            <Meter label="Spend" used={formatUsd(quota.cost)} limit={quota.budget === null ? null : formatUsd(quota.budget)} pct={quota.cost_pct} />
            <Meter label="Billable calls" used={formatNumber(quota.calls) ?? "0"} limit={quota.call_limit === null ? null : formatNumber(quota.call_limit)} pct={quota.calls_pct} />
          </div>
          <p
            className={cn(
              "mt-4 flex items-start gap-2 rounded-md px-3 py-2 text-[13px]",
              state === "exceeded" ? "bg-danger-soft text-danger" : state === "warning" ? "bg-warning-soft text-warning" : "bg-surface-soft text-muted-foreground",
            )}
            role={state === "exceeded" ? "alert" : undefined}
          >
            <StateIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              {state === "exceeded"
                ? `Limit reached — new AI requests are paused until ${utcDay(quota.period_end)}. Cached results remain available.`
                : state === "warning"
                  ? "Approaching the monthly limit. Owners and admins were notified."
                  : unlimited
                    ? "No monthly limits are set. Usage is still tracked."
                    : "Within limits. Owners and admins are notified at 80% and 100%."}
            </span>
          </p>
        </>
      )}
    </section>
  );
};
