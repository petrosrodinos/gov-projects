import { useState, type FC } from "react";
import { Link } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { Money } from "@/components/ui/data-unavailable";
import { CpvTagList } from "@/components/ui/cpv-tag";
import { formatDate, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Routes } from "@/routes/routes";
import type { TopCompetitor as CompetitorRankingRow, TopCompetitorsResult as CompetitorRanking } from "@/features/competitors/interfaces/competitors.interfaces";
import { SectionCard, TableState } from "./analytics-tables";

const CompetitorRow: FC<{ row: CompetitorRankingRow; rank: number; cpvLabels?: Record<string, string> }> = ({ row, rank, cpvLabels }) => {
  const [open, setOpen] = useState(false);
  return (
    <li className="rounded-md border border-border">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2.5 text-left hover:bg-surface-soft">
        <span className="w-5 shrink-0 text-[13px] tabular-nums text-muted-foreground">{rank}</span>
        <span className="min-w-0 flex-1 basis-48 text-sm font-medium">{row.supplier.name}</span>
        <span className="text-[13px] tabular-nums text-muted-foreground">
          <strong className="text-foreground">{formatNumber(row.awards)}</strong> wins
        </span>
        <Money value={row.total_value} compact className="w-20 text-right text-[13px]" />
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div className="space-y-3 border-t border-border px-3 py-3 text-[13px]">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <span>
              Average win <Money value={row.average_value} />
            </span>
            <span className="inline-flex items-center gap-1.5">
              CPV <CpvTagList codes={row.relevant_cpvs} max={4} labels={cpvLabels} />
            </span>
            <Link to={Routes.suppliers.detail(row.supplier.id)} className="text-primary hover:underline">
              Supplier profile →
            </Link>
          </div>
          {row.relevant_authorities.length > 0 && (
            <p className="text-muted-foreground">
              Frequent buyers:{" "}
              {row.relevant_authorities.map((a, i) => (
                <span key={a.id}>
                  {i > 0 && ", "}
                  <Link to={Routes.authorities.detail(a.id)} className="text-primary hover:underline">
                    {a.name}
                  </Link>{" "}
                  ({a.count})
                </span>
              ))}
            </p>
          )}
          <div>
            <p className="text-overline mb-1.5 text-muted-foreground">Recent wins</p>
            <ul className="space-y-1.5">
              {row.recent_wins.map((w) => (
                <li key={`${w.type}-${w.id}`} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                  <Link to={w.type === "contract" ? Routes.competitions.contract(w.id) : Routes.competitions.award(w.id)} className="min-w-0 flex-1 basis-64 truncate text-primary hover:underline" title={w.title}>
                    {w.title}
                  </Link>
                  <span className="text-caption text-muted-foreground">{w.authority ?? "Authority unavailable"}</span>
                  <span className="text-caption tabular-nums text-muted-foreground">{formatDate(w.date) ?? "Date unavailable"}</span>
                  <Money value={w.value} className="text-[13px]" />
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </li>
  );
};

export const CompetitorSection: FC<{ data: CompetitorRanking | undefined; loading: boolean; error?: string; cpvLabels?: Record<string, string> }> = ({ data, loading, error, cpvLabels }) => (
  <SectionCard
    title="Competitor intelligence"
    description={data ? `Suppliers winning similar competitions · ${formatNumber(data.records_analyzed)} public awards & contracts ${data.months >= 120 ? "across all available data" : `in the last ${data.months} months`}` : "Suppliers winning similar competitions"}
  >
    <TableState loading={loading} empty={!data?.suppliers.length} error={error}>
      <ol className="space-y-2">
        {data?.suppliers.map((row, i) => (
          <CompetitorRow key={row.supplier.id} row={row} rank={i + 1} cpvLabels={cpvLabels} />
        ))}
      </ol>
      <p className="mt-3 text-caption text-muted-foreground">Only lawfully public contracting data is shown (supplier name, public awards and contracts).</p>
    </TableState>
  </SectionCard>
);
