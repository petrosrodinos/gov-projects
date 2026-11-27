import type { FC } from "react";
import { Link } from "react-router-dom";
import { SearchX } from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import { DeadlineIndicator } from "@/components/ui/deadline-indicator";
import { ScorePill } from "@/components/ui/score-pill";
import { Money } from "@/components/ui/data-unavailable";
import { EmptyState } from "@/components/ui/empty-state";
import { CpvTagList } from "@/components/ui/cpv-tag";
import { ConsultationStatusFormOptions } from "@/config/constants/dropdowns/procurement/procurement-status-form.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { Routes } from "@/routes/routes";
import type { AiSearchResponse } from "@/features/search/interfaces/search.interfaces";
import { ConsultationStatuses, ProcurementStatuses, type OpportunityListItem } from "@/features/procurement/interfaces/procurement.interfaces";
import type { ContractListItem, HistoricalStats } from "@/features/historical/interfaces/historical.interfaces";
import type { TopCompetitorsResult as CompetitorRanking } from "@/features/competitors/interfaces/competitors.interfaces";
import type { ConsultationListItem as ConsultationListRow } from "@/features/consultations/interfaces/consultations.interfaces";
import type { AnalyticsAuthorityRow } from "@/features/analytics/interfaces/analytics.interfaces";
import { ContractsTable } from "@/pages/competitions/components/records-tables";
import { StatsKpiRow, WinningSuppliersPanel, BudgetVsFinalPanel } from "@/pages/historical/components/stats-panels";
import { CompetitorSection } from "@/pages/analytics/components/competitor-section";
import { AuthorityStatsTable, SectionCard } from "@/pages/analytics/components/analytics-tables";

const NoResults: FC = () => (
  <div className="rounded-lg border border-border bg-card">
    <EmptyState icon={SearchX} title="No matching records" description="Try rephrasing, widening the region or removing the budget limit." />
  </div>
);

const OpportunityResults: FC<{ rows: OpportunityListItem[] }> = ({ rows }) => (
  <ul className="divide-y divide-border rounded-lg border border-border bg-card">
    {rows.map((o) => (
      <li key={o.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={o.status} />
            <DeadlineIndicator deadline={o.submission_deadline} closed={o.status !== ProcurementStatuses.ACTIVE} compact />
          </div>
          <Link to={Routes.opportunities.detail(o.id)} className="line-clamp-2 text-[15px] font-semibold text-foreground hover:underline" title={o.title}>
            {o.title}
          </Link>
          <p className="text-[13px] text-muted-foreground">{o.authority?.name ?? "Authority unavailable"}</p>
          <CpvTagList codes={o.cpv_codes} />
        </div>
        <div className="flex shrink-0 items-center gap-4 sm:flex-col sm:items-end sm:gap-1.5">
          <Money value={o.estimated_value} className="text-sm font-medium" caption="excl. VAT" />
          {o.match && <ScorePill score={o.match.score} label="Match" />}
        </div>
      </li>
    ))}
  </ul>
);

const ConsultationResults: FC<{ rows: ConsultationListRow[] }> = ({ rows }) => (
  <ul className="divide-y divide-border rounded-lg border border-border bg-card">
    {rows.map((c) => (
      <li key={c.id} className="space-y-1.5 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={c.status === ConsultationStatuses.OPEN ? ProcurementStatuses.UPCOMING : c.status} label={`Consultation · ${getDropdownOptionLabel(ConsultationStatusFormOptions, c.status)}`} />
          {c.comment_deadline && <DeadlineIndicator deadline={c.comment_deadline} closed={c.status !== ConsultationStatuses.OPEN} compact />}
        </div>
        <Link to={Routes.consultations.detail(c.id)} className="line-clamp-2 text-[15px] font-semibold text-foreground hover:underline" title={c.title}>
          {c.title}
        </Link>
        <p className="text-[13px] text-muted-foreground">{c.authority?.name ?? c.authority_name ?? "Authority unavailable"}</p>
      </li>
    ))}
  </ul>
);

/** Renders AI search results according to `results.kind`. */
export const AiSearchResults: FC<{ results: AiSearchResponse["results"] }> = ({ results }) => {
  switch (results.kind) {
    case "opportunities": {
      const rows = (results.data ?? []) as OpportunityListItem[];
      return rows.length ? <OpportunityResults rows={rows} /> : <NoResults />;
    }
    case "consultations": {
      const rows = (results.data ?? []) as ConsultationListRow[];
      return rows.length ? <ConsultationResults rows={rows} /> : <NoResults />;
    }
    case "contracts": {
      const rows = (results.data ?? []) as ContractListItem[];
      return rows.length ? <ContractsTable rows={rows} /> : <NoResults />;
    }
    case "statistics": {
      const stats = results.data as HistoricalStats | undefined;
      if (!stats || stats.count === 0) return <NoResults />;
      return (
        <div className="space-y-4">
          <StatsKpiRow stats={stats} loading={false} />
          <div className="grid gap-4 lg:grid-cols-2">
            <WinningSuppliersPanel stats={stats} />
            <BudgetVsFinalPanel stats={stats} />
          </div>
        </div>
      );
    }
    case "competitors":
      return <CompetitorSection data={results.data as CompetitorRanking} loading={false} />;
    case "authorities": {
      const rows = (results.data ?? []) as AnalyticsAuthorityRow[];
      return rows.length ? (
        <SectionCard title="Contracting authorities" description="Ranked by total spending">
          <div className="overflow-x-auto">
            <AuthorityStatsTable rows={rows} />
          </div>
        </SectionCard>
      ) : (
        <NoResults />
      );
    }
    default:
      return <NoResults />;
  }
};
