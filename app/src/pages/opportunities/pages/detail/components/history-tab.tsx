import { useState, type FC } from "react";
import { Link } from "react-router-dom";
import { History } from "lucide-react";
import { SectionCard } from "@/components/ui/section-card";
import { KpiCard } from "@/components/ui/kpi-card";
import { Money } from "@/components/ui/data-unavailable";
import { EmptyState } from "@/components/ui/empty-state";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Routes } from "@/routes/routes";
import { formatMoney, formatNumber, formatPercent } from "@/lib/format";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { ComparableCpvLevelOptions, HistoryWindowOptions } from "@/config/constants/dropdowns/procurement/opportunity-detail.options";
import { useGetOpportunityHistory } from "@/features/opportunities/hooks/use-opportunities";
import type { OpportunityDetail } from "@/features/opportunities/interfaces/opportunities.interfaces";
import { ComparablesTable } from "./comparables-table";

const kpi = (v: number | null) => <Money value={v} compact />;

/** Comparable historical competitions: price statistics, top winners and the comparable records. */
export const HistoryTab: FC<{ opportunity: OpportunityDetail }> = ({ opportunity }) => {
  const [months, setMonths] = useState("36");
  const { data, isPending, isError, error } = useGetOpportunityHistory(opportunity.id, Number(months));

  const windowSelect = (
    <Select value={months} onValueChange={setMonths}>
      <SelectTrigger className="h-8 w-[160px]" aria-label="Look-back window">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {HistoryWindowOptions.map((o) => (
          <SelectItem key={o.id} value={o.id}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  if (isPending) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <KpiCard key={i} label="…" value={null} loading />
          ))}
        </div>
        <TableSkeleton rows={6} />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="rounded-lg border border-border bg-card">
        <EmptyState icon={History} title="Comparable data unavailable" description={error?.message} />
      </div>
    );
  }

  const { stats, criteria, records, top_suppliers } = data;

  if (!records.length) {
    return (
      <SectionCard title="Comparable historical competitions" actions={windowSelect}>
        <EmptyState icon={History} title="No comparable competitions found" description="No historical contracts or awards with a similar CPV were found in this period. Try a longer look-back window." className="py-8" />
      </SectionCard>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] text-muted-foreground">
          {formatNumber(stats.count)} comparable records · {getDropdownOptionLabel(ComparableCpvLevelOptions, criteria.cpv_level)} · {criteria.months > 0 ? `last ${criteria.months} months` : "all time"}
          {criteria.value_band && ` · value ${formatMoney(criteria.value_band[0], true)}–${formatMoney(criteria.value_band[1], true)}`}
        </p>
        {windowSelect}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard label="Comparables" value={formatNumber(stats.count)} />
        <KpiCard label="Median" value={kpi(stats.median)} />
        <KpiCard label="P25 – P75" value={stats.p25 !== null && stats.p75 !== null ? <span className="text-xl">{`${formatMoney(stats.p25, true)} – ${formatMoney(stats.p75, true)}`}</span> : kpi(null)} />
        <KpiCard
          label="Award / budget"
          value={stats.award_to_budget_ratio !== null ? formatPercent(stats.award_to_budget_ratio) : kpi(null)}
          caption={stats.below_budget_share !== null ? `${formatPercent(stats.below_budget_share)} below budget` : undefined}
        />
        <KpiCard label="Average" value={kpi(stats.average)} />
        <KpiCard label="P25" value={kpi(stats.p25)} />
        <KpiCard label="P75" value={kpi(stats.p75)} />
        <KpiCard label="Min – Max" value={stats.minimum !== null && stats.maximum !== null ? <span className="text-xl">{`${formatMoney(stats.minimum, true)} – ${formatMoney(stats.maximum, true)}`}</span> : kpi(null)} />
      </div>

      {top_suppliers.length > 0 && (
        <SectionCard title="Top winning suppliers" description="Among the comparable records">
          <ol className="grid gap-2 sm:grid-cols-2">
            {top_suppliers.map((s, i) => (
              <li key={s.id} className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-[13px]">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="font-code w-5 shrink-0 text-muted-foreground">{i + 1}</span>
                  <Link to={Routes.suppliers.detail(s.id)} className="truncate text-primary hover:underline">
                    {s.name}
                  </Link>
                </span>
                <span className="shrink-0 text-right tabular-nums">
                  <span className="font-medium">{s.wins}</span> <span className="text-muted-foreground">wins · {formatMoney(s.total, true)}</span>
                </span>
              </li>
            ))}
          </ol>
        </SectionCard>
      )}

      <SectionCard title="Comparable records" description="Sorted by similarity. Each record lists why it was selected." flush>
        <ComparablesTable rows={records.map((r) => ({ ...r, authority: r.authority_name }))} />
      </SectionCard>
    </div>
  );
};
