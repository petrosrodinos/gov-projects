import type { FC } from "react";
import { Link } from "react-router-dom";
import { Award, Building2, Calculator, Hash, Scale, Trophy } from "lucide-react";
import { KpiCard } from "@/components/ui/kpi-card";
import { Money, DataUnavailable } from "@/components/ui/data-unavailable";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, formatMoney, formatNumber, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Routes } from "@/routes/routes";
import type { HistoricalStats } from "@/features/historical/interfaces/historical.interfaces";
import type { AnalyticsAuthorityRow } from "@/features/analytics/interfaces/analytics.interfaces";

const Panel: FC<{ title: string; description?: string; icon?: React.ElementType; children: React.ReactNode; className?: string }> = ({ title, description, icon: Icon, children, className }) => (
  <section className={cn("min-w-0 rounded-lg border border-border bg-card p-5", className)} aria-label={title}>
    <header className="mb-4">
      <h2 className="text-card-title inline-flex items-center gap-2">
        {Icon && <Icon className="size-4 text-muted-foreground" aria-hidden />}
        {title}
      </h2>
      {description && <p className="text-caption text-muted-foreground">{description}</p>}
    </header>
    {children}
  </section>
);

export const StatsKpiRow: FC<{ stats: HistoricalStats | undefined; loading: boolean }> = ({ stats, loading }) => (
  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
    <KpiCard label="Competitions" icon={Hash} loading={loading} value={formatNumber(stats?.count) ?? "0"} caption={stats ? `${formatNumber(stats.distinct_authorities)} distinct buying organisations` : undefined} />
    <KpiCard label="Typical value (median)" icon={Scale} loading={loading} value={<Money value={stats?.median} compact />} caption="Half of the awards were below this value" />
    <KpiCard label="Average value" icon={Calculator} loading={loading} value={<Money value={stats?.average} compact />} caption={stats?.total_value ? `Total ${formatMoney(stats.total_value, true)}` : undefined} />
    <KpiCard
      label="Typical range (P25–P75)"
      icon={Trophy}
      loading={loading}
      value={stats?.p25 != null && stats?.p75 != null ? <span className="text-[22px]">{`${formatMoney(stats.p25, true)} – ${formatMoney(stats.p75, true)}`}</span> : <DataUnavailable />}
      caption="Middle 50% of winning values"
    />
  </div>
);

/** Min · P25 · median · P75 · max strip (box-plot style) in navy. */
export const ValueDistribution: FC<{ stats: HistoricalStats }> = ({ stats }) => {
  const { minimum: min, maximum: max, p25, p75, median } = stats;
  if (min === null || max === null || p25 === null || p75 === null || median === null || stats.count === 0)
    return (
      <Panel title="Value distribution">
        <DataUnavailable reason="Not enough records with a value." />
      </Panel>
    );
  // Log scale keeps long-tailed procurement values readable.
  const lo = Math.log10(Math.max(1, min));
  const hi = Math.log10(Math.max(1, max));
  const pos = (v: number) => (hi === lo ? 50 : ((Math.log10(Math.max(1, v)) - lo) / (hi - lo)) * 100);
  const points = [
    { label: "Min", value: min },
    { label: "P25", value: p25 },
    { label: "Median", value: median },
    { label: "P75", value: p75 },
    { label: "Max", value: max },
  ];
  return (
    <Panel title="Value distribution" description="Winning values on a logarithmic scale — the shaded band is the typical range (P25–P75).">
      <div className="relative mx-2 mt-2 h-10" role="img" aria-label={`Minimum ${formatMoney(min)}, 25th percentile ${formatMoney(p25)}, median ${formatMoney(median)}, 75th percentile ${formatMoney(p75)}, maximum ${formatMoney(max)}`}>
        <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-hairline-strong" />
        <div className="absolute top-1/2 h-6 -translate-y-1/2 rounded-sm bg-chart-1/20 ring-1 ring-chart-1/50" style={{ left: `${pos(p25)}%`, width: `${Math.max(1, pos(p75) - pos(p25))}%` }} />
        <div className="absolute top-1/2 h-8 w-0.5 -translate-y-1/2 bg-chart-1" style={{ left: `${pos(median)}%` }} />
        <div className="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-chart-1" style={{ left: `${pos(min)}%` }} />
        <div className="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-chart-1" style={{ left: `${pos(max)}%` }} />
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {points.map((p) => (
          <div key={p.label} className="min-w-0">
            <dt className="text-caption text-muted-foreground">{p.label}</dt>
            <dd className="truncate text-sm font-medium tabular-nums">{formatMoney(p.value)}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
};

export const AwardRatePanel: FC<{ stats: HistoricalStats }> = ({ stats }) => {
  const { tenders, awarded, rate, partial, awards_from } = stats.award_rate;
  return (
    <Panel title="Award rate" description="Share of tender notices in scope that reached an award, contract or payment." icon={Award}>
      {tenders === 0 || rate === null ? (
        <DataUnavailable reason="No tender notices match this scope." />
      ) : partial ? (
        <DataUnavailable reason={`Award records only cover ${awards_from ? `dates from ${formatDate(awards_from)}` : "a short recent window"}, so a rate for ${formatNumber(tenders)} tenders would be misleading.`} />
      ) : (
        <div className="space-y-3">
          <div className="flex items-baseline gap-2">
            <span className="text-kpi tabular-nums">{formatPercent(rate, 0)}</span>
            <span className="text-[13px] text-muted-foreground">awarded</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(rate * 100)} aria-label="Award rate">
            <div className="h-full rounded-full bg-chart-1" style={{ width: `${Math.max(1, Math.min(100, rate * 100))}%` }} />
          </div>
          <p className="text-[13px] tabular-nums text-muted-foreground">
            {formatNumber(awarded)} of {formatNumber(tenders)} tenders awarded
          </p>
        </div>
      )}
    </Panel>
  );
};

/** Budget (navy) vs final value (amber) per DESIGN.MD chart rule. */
export const BudgetVsFinalPanel: FC<{ stats: HistoricalStats }> = ({ stats }) => {
  const b = stats.budget_vs_final;
  const ratio = b.median_ratio;
  const budgetWidth = ratio && ratio > 1 ? 100 / ratio : 100;
  const finalWidth = ratio ? Math.min(100, ratio * 100) : 0;
  const onBudget = b.records_with_budget - b.below_budget - b.above_budget;
  return (
    <Panel title="Budget vs final value" description={`Based on ${formatNumber(b.records_with_budget)} records that report a budget.`} icon={Scale}>
      {!ratio || b.records_with_budget === 0 ? (
        <DataUnavailable reason="No records in scope report both a budget and a final value." />
      ) : (
        <div className="space-y-4">
          <div className="space-y-2" role="img" aria-label={`Median final value is ${formatPercent(ratio, 1)} of budget`}>
            <div className="flex items-center gap-3">
              <span className="w-16 shrink-0 text-caption text-muted-foreground">Budget</span>
              <div className="h-4 flex-1">
                <div className="h-full rounded-sm bg-chart-1" style={{ width: `${budgetWidth}%` }} />
              </div>
              <span className="w-14 shrink-0 text-right text-[13px] tabular-nums">100%</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="w-16 shrink-0 text-caption text-muted-foreground">Final</span>
              <div className="h-4 flex-1">
                <div className="h-full rounded-sm bg-chart-3" style={{ width: `${finalWidth}%` }} />
              </div>
              <span className="w-14 shrink-0 text-right text-[13px] tabular-nums">{formatPercent(ratio, 1)}</span>
            </div>
          </div>
          <p className="text-[13px]">
            Typical final value is <strong className="tabular-nums">{formatPercent(Math.abs(1 - ratio), 1)}</strong> {ratio < 1 ? "below" : ratio > 1 ? "above" : "at"} budget (median).
          </p>
          <dl className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-md bg-surface-soft p-2">
              <dt className="text-caption text-muted-foreground">Below budget</dt>
              <dd className="text-sm font-semibold tabular-nums">{formatNumber(b.below_budget)}</dd>
            </div>
            <div className="rounded-md bg-surface-soft p-2">
              <dt className="text-caption text-muted-foreground">On budget</dt>
              <dd className="text-sm font-semibold tabular-nums">{formatNumber(Math.max(0, onBudget))}</dd>
            </div>
            <div className="rounded-md bg-surface-soft p-2">
              <dt className="text-caption text-muted-foreground">Above budget</dt>
              <dd className="text-sm font-semibold tabular-nums">{formatNumber(b.above_budget)}</dd>
            </div>
          </dl>
        </div>
      )}
    </Panel>
  );
};

export const WinningSuppliersPanel: FC<{ stats: HistoricalStats }> = ({ stats }) => (
  <Panel title="Who won — most frequent suppliers" description="Top 10 suppliers by number of wins in this scope." icon={Trophy}>
    {stats.top_suppliers.length === 0 ? (
      <DataUnavailable reason="No winning suppliers recorded for this scope." />
    ) : (
      <div className="overflow-x-auto">
        <Table className="text-[13px]">
          <TableHeader>
            <TableRow>
              <TableHead className="w-10 bg-surface-soft">#</TableHead>
              <TableHead className="bg-surface-soft">Supplier</TableHead>
              <TableHead className="bg-surface-soft text-right">Wins</TableHead>
              <TableHead className="bg-surface-soft text-right">Total value</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {stats.top_suppliers.map((s, i) => (
              <TableRow key={s.id}>
                <TableCell className="tabular-nums text-muted-foreground">{i + 1}</TableCell>
                <TableCell>
                  <Link to={Routes.suppliers.detail(s.id)} className="line-clamp-2 min-w-[160px] text-primary hover:underline">
                    {s.name}
                  </Link>
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatNumber(s.wins)}</TableCell>
                <TableCell className="text-right">
                  <Money value={s.total} className="whitespace-nowrap" />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    )}
  </Panel>
);

export const RepeatBuyersPanel: FC<{ rows: AnalyticsAuthorityRow[] | undefined; loading: boolean }> = ({ rows, loading }) => (
  <Panel title="Organisations that buy repeatedly" description="Top contracting authorities for the same CPV / region / project scope over the last 3 years." icon={Building2}>
    {loading ? (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-8 w-full" />
        ))}
      </div>
    ) : !rows?.length ? (
      <DataUnavailable reason="No authorities found for this scope." />
    ) : (
      <div className="overflow-x-auto">
        <Table className="text-[13px]">
          <TableHeader>
            <TableRow>
              <TableHead className="bg-surface-soft">Authority</TableHead>
              <TableHead className="bg-surface-soft text-right">Procurements</TableHead>
              <TableHead className="bg-surface-soft text-right">Total spending</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.authority.id}>
                <TableCell>
                  <Link to={Routes.authorities.detail(r.authority.id)} className="line-clamp-2 min-w-[160px] text-primary hover:underline">
                    {r.authority.name}
                  </Link>
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatNumber(r.procurements)}</TableCell>
                <TableCell className="text-right">
                  <Money value={r.total_spending} className="whitespace-nowrap" />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    )}
  </Panel>
);
