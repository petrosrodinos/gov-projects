import { useMemo, type FC, type ReactNode } from "react";
import { Ban, Coins, DatabaseZap, Sparkles, Timer } from "lucide-react";
import { ChartCard, SimpleBarChart, CHART_COLORS } from "@/components/ui/charts";
import { EmptyState } from "@/components/ui/empty-state";
import { KpiCard } from "@/components/ui/kpi-card";
import { Progress } from "@/components/ui/progress";
import { SectionCard } from "@/components/ui/section-card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import { UsdAreaChart } from "@/components/ui/usd-area-chart";
import { AiFeatureOptions } from "@/config/constants/dropdowns/ai-usage/ai-feature.options";
import { AiUsageScopes, type AiUsageDaily, type AiUsageReport as Report, type AiUsageScope } from "@/features/ai-usage/interfaces/ai-usage.interfaces";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { formatCompact, formatDurationMs, formatNumber, formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";

const pad = (n: number) => String(n).padStart(2, "0");
const int = (v: number | null | undefined) => formatNumber(v ?? 0) ?? "0";
const share = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0);

type DayPoint = AiUsageDaily & { label: string } & Record<string, unknown>;

/** Fills days without usage so the daily series is continuous. */
const fillDays = (daily: AiUsageDaily[], days: number): DayPoint[] => {
  const byDay = new Map(daily.map((d) => [d.day, d]));
  const today = new Date();
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - (days - 1 - i)));
    const key = d.toISOString().slice(0, 10);
    const entry = byDay.get(key) ?? { day: key, calls: 0, cost: 0, cached: 0, failed: 0, blocked: 0, input_tokens: 0, output_tokens: 0 };
    return { ...entry, label: `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}` };
  });
};

const Share: FC<{ value: number; total: number }> = ({ value, total }) => {
  const pct = share(value, total);
  return (
    <div className="flex items-center justify-end gap-2">
      <Progress value={Math.min(100, pct)} aria-hidden className="hidden h-1.5 w-16 bg-surface-soft sm:block [&>div]:bg-ai" />
      <span className="w-10 text-right tabular-nums">{pct.toFixed(0)}%</span>
    </div>
  );
};

const Num: FC<{ children: ReactNode; className?: string }> = ({ children, className }) => <TableCell className={cn("text-right text-[13px] tabular-nums whitespace-nowrap", className)}>{children}</TableCell>;

const Breakdown: FC<{ title: string; description?: string; empty: string; children: ReactNode; hasRows: boolean; minWidth: string; className?: string }> = ({ title, description, empty, children, hasRows, minWidth, className }) => (
  <SectionCard title={title} description={description} flush className={className}>
    {hasRows ? (
      <div className="overflow-x-auto">
        <Table className={minWidth}>{children}</Table>
      </div>
    ) : (
      <EmptyState icon={Sparkles} title={empty} />
    )}
  </SectionCard>
);

const featureLabel = (f: string) => getDropdownOptionLabel(AiFeatureOptions, f);

interface AiUsageReportProps {
  report: Report | undefined;
  loading: boolean;
  scope: AiUsageScope;
  /** Filter the usage table by a breakdown row (feature / model / organization / user). */
  onDrillDown?: (filter: { feature?: string; model?: string; organization_id?: string; user_id?: string }) => void;
}

/** KPIs, daily cost/calls charts and breakdowns for an AI usage report (platform or organization scope). */
export const AiUsageReport: FC<AiUsageReportProps> = ({ report, loading, scope, onDrillDown }) => {
  const series = useMemo(() => (report ? fillDays(report.daily, report.days) : []), [report]);
  const t = report?.totals;
  const tokens = (t?.input_tokens ?? 0) + (t?.output_tokens ?? 0);
  const tableRows = series.map((d) => ({ day: d.label, calls: d.calls, cost: formatUsd(d.cost), cached: d.cached, failed: d.failed, blocked: d.blocked }));
  const billable = t ? t.calls - t.cached - t.blocked : 0;
  const drillable = (filter: Parameters<NonNullable<AiUsageReportProps["onDrillDown"]>>[0]) =>
    onDrillDown ? { role: "button", tabIndex: 0, className: "cursor-pointer hover:bg-surface-soft", onClick: () => onDrillDown(filter), onKeyDown: (e: React.KeyboardEvent) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onDrillDown(filter)) } : {};

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard label="AI calls" icon={Sparkles} loading={loading} value={int(t?.calls)} caption={`${formatCompact(tokens)} tokens · ${int(billable)} billable`} />
        <KpiCard label="AI cost" icon={Coins} loading={loading} value={<span className="text-ai">{formatUsd(t?.cost)}</span>} caption={billable > 0 && t ? `${formatUsd(t.cost / billable)} per billable call` : "Billed in USD"} />
        <KpiCard label="Cache hit rate" icon={DatabaseZap} loading={loading} value={t?.calls ? `${share(t.cached, t.calls).toFixed(0)}%` : "—"} caption={`${int(t?.cached)} served from cache (free)`} />
        <KpiCard
          label="Failed · blocked"
          icon={Ban}
          loading={loading}
          value={
            <span>
              <span className={t?.failed ? "text-danger" : undefined}>{int(t?.failed)}</span>
              <span className="text-muted-foreground"> · </span>
              <span className={t?.blocked ? "text-warning" : undefined}>{int(t?.blocked)}</span>
            </span>
          }
          caption={t?.calls ? `${share(t.failed, t.calls).toFixed(1)}% failure rate` : "Blocked = monthly limit reached"}
        />
        <KpiCard label="Avg latency" icon={Timer} loading={loading} value={formatDurationMs(t?.avg_latency_ms) ?? "—"} caption="Successful provider calls" />
      </div>

      {loading || !report ? (
        <div className="grid gap-4 xl:grid-cols-2">
          <Skeleton className="h-[372px] rounded-lg" />
          <Skeleton className="h-[372px] rounded-lg" />
        </div>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-2">
          <ChartCard
            title="Daily AI cost"
            description="USD per day (UTC)"
            ariaDescription={`Daily AI cost over the last ${report.days} days, total ${formatUsd(report.totals.cost)}`}
            table={{ columns: [{ key: "day", label: "Day" }, { key: "cost", label: "Cost (USD)", align: "right" }], rows: tableRows }}
          >
            <UsdAreaChart data={series} xKey="label" yKey="cost" />
          </ChartCard>
          <ChartCard
            title="Daily AI calls"
            description="Calls per day (UTC), including cached and blocked"
            ariaDescription={`Daily AI calls over the last ${report.days} days, total ${int(report.totals.calls)}`}
            table={{
              columns: [
                { key: "day", label: "Day" },
                { key: "calls", label: "Calls", format: "number", align: "right" },
                { key: "cached", label: "Cached", format: "number", align: "right" },
                { key: "failed", label: "Failed", format: "number", align: "right" },
                { key: "blocked", label: "Blocked", format: "number", align: "right" },
              ],
              rows: tableRows,
            }}
          >
            <SimpleBarChart data={series} xKey="label" yKey="calls" color={CHART_COLORS[0]} />
          </ChartCard>
        </div>
      )}

      {loading || !report ? (
        <TableSkeleton rows={6} />
      ) : (
        <>
          <Breakdown title="By feature" description={onDrillDown ? "Sorted by cost · select a row to filter the records below" : "Sorted by cost"} empty="No AI usage in this window" hasRows={report.by_feature.length > 0} minWidth="min-w-[760px]">
            <TableHeader className="bg-surface-soft">
              <TableRow>
                <TableHead>Feature</TableHead>
                <TableHead className="text-right">Calls</TableHead>
                <TableHead className="text-right">Cost</TableHead>
                <TableHead className="text-right">Share of cost</TableHead>
                <TableHead className="text-right">Input tokens</TableHead>
                <TableHead className="text-right">Output tokens</TableHead>
                <TableHead className="text-right">Avg latency</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.by_feature.map((f) => (
                <TableRow key={f.feature} {...drillable({ feature: f.feature })}>
                  <TableCell className="text-[13px] font-medium">
                    {featureLabel(f.feature)}
                    <span className="ml-2 font-code text-[11px] text-muted-foreground">{f.feature}</span>
                  </TableCell>
                  <Num>{int(f.calls)}</Num>
                  <Num className="text-ai">{formatUsd(f.cost)}</Num>
                  <Num>
                    <Share value={f.cost} total={report.totals.cost} />
                  </Num>
                  <Num>{int(f.input_tokens)}</Num>
                  <Num>{int(f.output_tokens)}</Num>
                  <Num>{formatDurationMs(f.avg_latency_ms) ?? "—"}</Num>
                </TableRow>
              ))}
            </TableBody>
          </Breakdown>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-2">
            <Breakdown title="By model" empty="No model usage" hasRows={report.by_model.length > 0} minWidth="min-w-[460px]">
              <TableHeader className="bg-surface-soft">
                <TableRow>
                  <TableHead>Model</TableHead>
                  <TableHead className="text-right">Calls</TableHead>
                  <TableHead className="text-right">Tokens</TableHead>
                  <TableHead className="text-right">Cost</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.by_model.map((m) => (
                  <TableRow key={m.model} {...drillable({ model: m.model })}>
                    <TableCell className="font-code text-[12px]">{m.model}</TableCell>
                    <Num>{int(m.calls)}</Num>
                    <Num>{formatCompact(m.input_tokens + m.output_tokens)}</Num>
                    <Num className="text-ai">{formatUsd(m.cost)}</Num>
                  </TableRow>
                ))}
              </TableBody>
            </Breakdown>

            {scope === AiUsageScopes.PLATFORM ? (
              <Breakdown title="By organization" description="Top 20 by cost" empty="No organization usage" hasRows={report.by_organization.length > 0} minWidth="min-w-[420px]">
                <TableHeader className="bg-surface-soft">
                  <TableRow>
                    <TableHead>Organization</TableHead>
                    <TableHead className="text-right">Calls</TableHead>
                    <TableHead className="text-right">Cost</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.by_organization.map((o, i) => (
                    <TableRow key={o.organization.id ?? i} {...(o.organization.id ? drillable({ organization_id: o.organization.id }) : {})}>
                      <TableCell className="text-[13px] font-medium">{o.organization.name}</TableCell>
                      <Num>{int(o.calls)}</Num>
                      <Num className="text-ai">{formatUsd(o.cost)}</Num>
                    </TableRow>
                  ))}
                </TableBody>
              </Breakdown>
            ) : (
              <Breakdown title="By member" description="Top 20 by cost" empty="No member usage yet" hasRows={report.by_user.length > 0} minWidth="min-w-[420px]">
                <TableHeader className="bg-surface-soft">
                  <TableRow>
                    <TableHead>Member</TableHead>
                    <TableHead className="text-right">Calls</TableHead>
                    <TableHead className="text-right">Cost</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.by_user.map((u, i) => (
                    <TableRow key={u.user.id ?? i} {...(u.user.id ? drillable({ user_id: u.user.id }) : {})}>
                      <TableCell className="max-w-[260px] text-[13px]">
                        <span className="block truncate font-medium">{u.user.full_name ?? u.user.email}</span>
                        {u.user.full_name && <span className="block truncate text-caption text-muted-foreground">{u.user.email}</span>}
                      </TableCell>
                      <Num>{int(u.calls)}</Num>
                      <Num className="text-ai">{formatUsd(u.cost)}</Num>
                    </TableRow>
                  ))}
                </TableBody>
              </Breakdown>
            )}
          </div>
        </>
      )}
    </div>
  );
};
