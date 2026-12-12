import { useState, type FC } from "react";
import { Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/empty-state";
import { CardGridSkeleton } from "@/components/ui/table-skeleton";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { useExplainProjectMatch, useGetProjectMatches, useUpdateProjectMatch } from "@/features/projects/hooks/use-projects";
import type { ProjectMatchesQuery } from "@/features/projects/interfaces/projects.interfaces";
import type { MatchStatus } from "@/features/procurement/interfaces/procurement.interfaces";
import { MatchSortOptions, MatchStatusFilterOptions, MinScoreFilterOptions } from "@/config/constants/dropdowns/projects/project-match.options";
import { OpportunityMatchItem } from "../opportunity-match-item";

interface OpportunitiesTabProps {
  projectId: string;
  canEdit: boolean;
  onRematch?: () => void;
  rematching?: boolean;
}

export const OpportunitiesTab: FC<OpportunitiesTabProps> = ({ projectId, canEdit, onRematch, rematching }) => {
  const [query, setQuery] = useState<ProjectMatchesQuery>({ page: 1, limit: 25, min_score: 0, active_only: true, order_by: "score" });
  const { data, isPending, isError, error, refetch, isFetching } = useGetProjectMatches(projectId, query);
  const updateMatch = useUpdateProjectMatch();
  const explain = useExplainProjectMatch();

  const set = (patch: Partial<ProjectMatchesQuery>) => setQuery((q) => ({ ...q, page: 1, ...patch }));
  const filtered = (query.min_score ?? 0) > 0 || !!query.status || !query.active_only;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface-soft p-3 lg:flex-row lg:flex-wrap lg:items-center">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:flex lg:flex-1">
          <Select value={String(query.min_score ?? 0)} onValueChange={(v) => set({ min_score: Number(v) })}>
            <SelectTrigger className="bg-card lg:w-[190px]" aria-label="Minimum score">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MinScoreFilterOptions.map((o) => (
                <SelectItem key={o.id} value={o.id}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={query.status ?? "all"} onValueChange={(v) => set({ status: v === "all" ? undefined : (v as MatchStatus) })}>
            <SelectTrigger className="bg-card lg:w-[170px]" aria-label="Match status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MatchStatusFilterOptions.map((o) => (
                <SelectItem key={o.id} value={o.id}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={query.order_by ?? "score"} onValueChange={(v) => set({ order_by: v as ProjectMatchesQuery["order_by"] })}>
            <SelectTrigger className="bg-card lg:w-[190px]" aria-label="Sort by">
              <span className="truncate">
                <span className="text-muted-foreground">Sort: </span>
                <SelectValue />
              </span>
            </SelectTrigger>
            <SelectContent>
              {MatchSortOptions.map((o) => (
                <SelectItem key={o.id} value={o.id}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <Switch id="active-only" checked={!!query.active_only} onCheckedChange={(v) => set({ active_only: v })} />
          <Label htmlFor="active-only" className="text-[13px] font-normal">
            Only open for bidding
          </Label>
        </div>
      </div>

      {isPending ? (
        <CardGridSkeleton count={4} className="xl:grid-cols-1" />
      ) : isError ? (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState icon={Target} title="Could not load matches" description={error.message} action={<Button variant="outline" onClick={() => refetch()}>Try again</Button>} />
        </div>
      ) : !data.data.length ? (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState
            icon={Target}
            title={filtered ? "No matches for these filters" : "No matches yet"}
            description={filtered ? "Lower the minimum score, include closed procedures or change the status filter." : "Matching runs in the background after you create or edit criteria. Re-run it if you just changed something."}
            action={
              filtered ? (
                <Button variant="outline" onClick={() => set({ min_score: 0, status: undefined, active_only: true })}>
                  Reset filters
                </Button>
              ) : canEdit && onRematch ? (
                <Button onClick={onRematch} loading={rematching}>
                  Re-run matching
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className={isFetching ? "space-y-3 opacity-70 transition-opacity" : "space-y-3"}>
          {data.data.map((m) => (
            <OpportunityMatchItem
              key={m.id}
              match={m}
              canEdit={canEdit}
              updating={updateMatch.isPending && updateMatch.variables?.matchId === m.id}
              explaining={explain.isPending && explain.variables?.matchId === m.id}
              onStatusChange={(status) => updateMatch.mutate({ projectId, matchId: m.id, status })}
              onExplain={(language) => explain.mutate({ projectId, matchId: m.id, language })}
            />
          ))}
          <PaginationBar page={data.pagination.page} totalPages={data.pagination.total_pages} total={data.pagination.total} limit={data.pagination.limit} onPageChange={(page) => setQuery((q) => ({ ...q, page }))} onLimitChange={(limit) => set({ limit })} />
        </div>
      )}
    </div>
  );
};
