import type { FC } from "react";
import { Link } from "react-router-dom";
import { Flame, Inbox, RefreshCw, Sparkle, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { KpiCard } from "@/components/ui/kpi-card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { useGetProjectMatches } from "@/features/projects/hooks/use-projects";
import type { ProjectDetail } from "@/features/projects/interfaces/projects.interfaces";
import { ProcurementStageFormOptions } from "@/config/constants/dropdowns/procurement/procurement-type-form.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { formatDateTime, formatNumber, formatRelative } from "@/lib/format";
import { Routes } from "@/routes/routes";
import { OpportunityCompactItem } from "../opportunity-match-item";
import { FiltersSection } from "./filters-section";

interface OverviewTabProps {
  project: ProjectDetail;
  canEdit: boolean;
  onRematch: () => void;
  rematching: boolean;
}

export const OverviewTab: FC<OverviewTabProps> = ({ project, canEdit, onRematch, rematching }) => {
  const { data: top, isPending } = useGetProjectMatches(project.id, { page: 1, limit: 5, order_by: "score", active_only: true });
  const s = project.stats;
  const tab = (t: string) => Routes.projects.tab(project.id, t);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Active matches" value={formatNumber(s?.active_matches ?? 0)} caption="Open for bidding" icon={Target} to={tab("opportunities")} />
        <KpiCard label="New" value={formatNumber(s?.new_matches ?? 0)} caption="Not reviewed yet" icon={Inbox} to={tab("opportunities")} />
        <KpiCard label="High score" value={formatNumber(s?.high_score_matches ?? 0)} caption="Score 80 or above" icon={Flame} to={tab("opportunities")} />
        <KpiCard label="Total matches" value={formatNumber(s?.total_matches ?? 0)} caption="Including closed procedures" icon={Sparkle} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0 space-y-6">
          <section className="rounded-lg border border-border bg-card">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
              <h2 className="text-card-title">Top matches</h2>
              <Button asChild variant="ghost" size="sm">
                <Link to={tab("opportunities")}>View all</Link>
              </Button>
            </header>
            <div className="p-3">
              {isPending ? (
                <div className="space-y-2 p-2">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-14 w-full" />
                  ))}
                </div>
              ) : !top?.data.length ? (
                <EmptyState icon={Target} title="No open matches yet" description="Matching runs in the background. Re-run it after changing criteria." className="py-8" />
              ) : (
                <ul className="divide-y divide-border">
                  {top.data.map((m) => (
                    <li key={m.id}>
                      <OpportunityCompactItem match={m} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
          <FiltersSection project={project} canEdit={canEdit} />
        </div>

        <aside className="space-y-6">
          <section className="space-y-3 rounded-lg border border-border bg-card p-5">
            <h2 className="text-card-title">Matching</h2>
            <p className="text-[13px] text-muted-foreground">
              {project.last_matched_at ? (
                <>
                  Last matched <span className="text-foreground">{formatRelative(project.last_matched_at)}</span>
                  <span className="block text-caption tabular-nums">{formatDateTime(project.last_matched_at)}</span>
                </>
              ) : (
                "Not matched yet — the first run starts shortly after creation."
              )}
            </p>
            {canEdit && (
              <Button variant="outline" onClick={onRematch} loading={rematching} className="w-full">
                {!rematching && <RefreshCw />} Re-run matching
              </Button>
            )}
          </section>
          <section className="space-y-4 rounded-lg border border-border bg-card p-5">
            <div>
              <h2 className="text-overline text-muted-foreground">Description</h2>
              {project.description ? <p className="mt-1 whitespace-pre-line text-sm">{project.description}</p> : <p className="mt-1 text-[13px] italic text-muted-foreground">No description.</p>}
            </div>
            <div>
              <h2 className="text-overline text-muted-foreground">Goals</h2>
              {project.goals ? <p className="mt-1 whitespace-pre-line text-sm">{project.goals}</p> : <p className="mt-1 text-[13px] italic text-muted-foreground">No goals defined.</p>}
            </div>
            <div>
              <h2 className="text-overline text-muted-foreground">Stages</h2>
              {project.stages.length ? (
                <ul className="mt-1.5 flex flex-wrap gap-1">
                  {project.stages.map((st) => (
                    <li key={st} className="rounded-sm bg-surface-soft px-1.5 py-0.5 text-xs font-medium text-body">
                      {getDropdownOptionLabel(ProcurementStageFormOptions, st)}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-[13px] italic text-muted-foreground">All stages.</p>
              )}
            </div>
            <p className="border-t border-border pt-3 text-caption text-muted-foreground">
              Created by {project.created_by?.full_name ?? project.created_by?.email ?? "a former member"} · {formatDateTime(project.created_at)}
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
};
