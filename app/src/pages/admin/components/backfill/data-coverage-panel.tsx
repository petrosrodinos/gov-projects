import { useState, type FC } from "react";
import { BarChart3, Link2Off } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CHART_COLORS, SimpleBarChart } from "@/components/ui/charts";
import { SectionCard } from "@/components/ui/section-card";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetBackfillCoverage, useGetBackfillMonthly } from "@/features/admin/hooks/use-backfills";
import type { CoverageDataset } from "@/features/admin/interfaces/backfill.interfaces";
import { formatDate, formatNumber, formatRelative } from "@/lib/format";
import { QueryError } from "@/pages/admin/components/admin-ui";

const checkpointLabel = (c: CoverageDataset["checkpoint"]) => {
  if (!c) return "No checkpoint yet";
  const cursor = c.cursor as { day?: string; last_id?: number } | null;
  if (cursor?.day) return `Incremental sync at ${cursor.day}`;
  if (cursor?.last_id) return `Incremental sync at id ${cursor.last_id}`;
  return c.last_source_date ? `Incremental sync reached ${formatDate(c.last_source_date)}` : "Incremental sync up to date";
};

const MonthlyChart: FC<{ dataset: string; label: string }> = ({ dataset, label }) => {
  const { data, isPending, isError, error } = useGetBackfillMonthly(dataset, 36);
  if (isPending) return <Skeleton className="h-44 w-full" />;
  if (isError) return <p className="text-[13px] text-destructive">{error.message}</p>;
  const empty = data.months.filter((m) => m.count === 0).length;
  return (
    <div className="space-y-2">
      <p className="text-[12px] text-muted-foreground">
        {label} per month, last 36 months. {empty > 0 ? `${empty} month${empty === 1 ? "" : "s"} with no records, which usually means a gap to backfill.` : "No empty months."}
      </p>
      <div className="h-44">
        <SimpleBarChart data={data.months} xKey="month" yKey="count" format="number" color={CHART_COLORS[0]} />
      </div>
    </div>
  );
};

/** Stored volume, date span and incremental checkpoint per dataset, with a per-month gap view. */
export const DataCoveragePanel: FC = () => {
  const { data, isPending, isError, error, refetch } = useGetBackfillCoverage();
  const [open, setOpen] = useState<string | null>(null);
  const selected = data?.datasets.find((d) => d.dataset === open);

  return (
    <SectionCard title="Data coverage" description="What is stored per dataset today, how far back it reaches and where the incremental sync is.">
      {isPending ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full rounded-md" />
          ))}
        </div>
      ) : isError ? (
        <QueryError message={error.message} onRetry={() => refetch()} />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {data.datasets.map((d) => (
              <div key={d.dataset} className="space-y-2 rounded-md border border-border bg-card p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-[14px] font-medium">{d.label}</h4>
                    <p className="text-[22px] font-semibold tabular-nums">{formatNumber(d.total)}</p>
                  </div>
                  <Button size="sm" variant={open === d.dataset ? "secondary" : "ghost"} aria-pressed={open === d.dataset} onClick={() => setOpen(open === d.dataset ? null : d.dataset)}>
                    <BarChart3 /> Months
                  </Button>
                </div>
                <dl className="space-y-0.5 text-[12px] text-muted-foreground">
                  <div className="flex justify-between gap-2">
                    <dt>Oldest</dt>
                    <dd className="tabular-nums text-foreground">{formatDate(d.oldest) ?? "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt>Newest</dt>
                    <dd className="tabular-nums text-foreground">{formatDate(d.newest) ?? "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt>Last 30 days</dt>
                    <dd className="tabular-nums text-foreground">{formatNumber(d.last_30_days)}</dd>
                  </div>
                </dl>
                <p className="text-[12px] text-muted-foreground">
                  {checkpointLabel(d.checkpoint)}
                  {d.checkpoint?.updated_at ? ` · ${formatRelative(d.checkpoint.updated_at)}` : ""}
                </p>
              </div>
            ))}
          </div>

          {selected && <MonthlyChart dataset={selected.dataset} label={selected.label} />}

          {data.unlinked_awards_and_contracts > 0 && (
            <p className="flex items-start gap-2 rounded-md bg-info-soft px-3 py-2 text-[13px]">
              <Link2Off className="mt-0.5 size-4 shrink-0 text-info" aria-hidden />
              <span>
                <span className="tabular-nums font-medium">{formatNumber(data.unlinked_awards_and_contracts)}</span> awards and contracts reference a tender but are not linked to one yet. A backfill with the link step enabled attaches them.
              </span>
            </p>
          )}
          <p className="text-[12px] text-muted-foreground">
            Dates are the record date in each dataset (publication, award, signing or payment date). Platform request cap: <span className="tabular-nums">{data.platform_requests_per_minute}</span>/min (set by{" "}
            <code className="text-[11px]">SOURCE_MAX_REQUESTS_PER_MINUTE</code> on the API; raising it speeds up every backfill).
          </p>
        </div>
      )}
    </SectionCard>
  );
};
