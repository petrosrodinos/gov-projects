import { useState, type FC } from "react";
import { useNavigate } from "react-router-dom";
import { Bookmark, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { FilterChip } from "@/components/ui/filter-chip";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import { useDeleteSavedSearch, useGetSavedSearches, useRunSavedSearch } from "@/features/saved-searches/hooks/use-saved-searches";
import type { SavedSearch } from "@/features/saved-searches/interfaces/saved-searches.interfaces";
import type { ProjectDetail } from "@/features/projects/interfaces/projects.interfaces";
import { filterToOpportunityQuery } from "@/features/projects/utils/project-filter.utils";
import { SavedSearchScopeFormOptions, ScheduleFrequencyFormOptions, SearchVisibilityFormOptions } from "@/config/constants/dropdowns/notifications/notification-form.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { formatNumber, formatRelative } from "@/lib/format";
import { SavedSearchFormDialog } from "@/pages/saved-searches/components/saved-search-form-dialog";
import { savedSearchUrl, summarizeSavedQuery } from "@/pages/saved-searches/utils/saved-search-query";
import { getPrimaryFilter } from "../../utils/project-form-values";

type DialogMode = Parameters<typeof SavedSearchFormDialog>[0]["mode"];

export const SavedSearchesTab: FC<{ project: ProjectDetail; canEdit: boolean }> = ({ project, canEdit }) => {
  const navigate = useNavigate();
  const { data: searches, isPending, isError, error, refetch } = useGetSavedSearches(project.id);
  const runSearch = useRunSavedSearch();
  const deleteSearch = useDeleteSavedSearch();
  const [dialog, setDialog] = useState<DialogMode>(null);
  const [deleting, setDeleting] = useState<SavedSearch | null>(null);

  const openCreate = () => {
    const primary = getPrimaryFilter(project);
    setDialog({ type: "create", scope: "opportunities", query: primary ? filterToOpportunityQuery(primary.definition) : {}, defaultProjectId: project.id, defaultName: `${project.name} — criteria` });
  };

  const run = (s: SavedSearch) => runSearch.mutate({ id: s.id }, { onSuccess: () => navigate(savedSearchUrl(s.scope, s.query)) });

  const createButton = canEdit ? (
    <Button onClick={openCreate}>
      <Plus /> Save project criteria as search
    </Button>
  ) : undefined;

  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-card-title">Saved searches</h2>
          <p className="text-[13px] text-muted-foreground">Reusable searches linked to this project. Schedule them to be notified about new results.</p>
        </div>
        {createButton}
      </header>

      {isPending ? (
        <div className="space-y-3 p-5">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-md" />
          ))}
        </div>
      ) : isError ? (
        <EmptyState icon={Bookmark} title="Could not load saved searches" description={error.message} action={<Button variant="outline" onClick={() => refetch()}>Try again</Button>} />
      ) : !searches.length ? (
        <EmptyState icon={Bookmark} title="No saved searches for this project" description="Save the project's criteria as a search, or use “Save as search” on the Opportunities page and link it to this project." action={createButton} />
      ) : (
        <ul className="divide-y divide-border">
          {searches.map((s) => {
            const chips = summarizeSavedQuery(s.scope, s.query, { [project.id]: project.name });
            return (
              <li key={s.id} className="flex flex-col gap-3 px-5 py-4 md:flex-row md:items-start md:justify-between">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{s.name}</span>
                    <span className="rounded-sm bg-surface-soft px-1.5 py-0.5 text-[11px] font-medium text-body">{getDropdownOptionLabel(SavedSearchScopeFormOptions, s.scope)}</span>
                  </div>
                  {s.description && <p className="text-[13px] text-muted-foreground">{s.description}</p>}
                  {chips.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {chips.slice(0, 6).map((c) => (
                        <FilterChip key={c} label={c} />
                      ))}
                      {chips.length > 6 && <span className="self-center text-caption text-muted-foreground">+{chips.length - 6}</span>}
                    </div>
                  )}
                  <p className="flex flex-wrap gap-x-3 text-caption text-muted-foreground">
                    <span>{getDropdownOptionLabel(ScheduleFrequencyFormOptions, s.schedule)}</span>
                    <span>{getDropdownOptionLabel(SearchVisibilityFormOptions, s.visibility)}</span>
                    {s.last_run_at ? (
                      <span className="tabular-nums">
                        Last run {formatRelative(s.last_run_at)} · {formatNumber(s.last_result_count ?? 0)} results
                      </span>
                    ) : (
                      <span>Never run</span>
                    )}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button variant="outline" size="sm" onClick={() => run(s)} loading={runSearch.isPending && runSearch.variables?.id === s.id}>
                    <Play /> Run
                  </Button>
                  {canEdit && (
                    <>
                      <Button variant="ghost" size="icon" onClick={() => setDialog({ type: "edit", search: s })} aria-label={`Edit ${s.name}`}>
                        <Pencil />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => setDeleting(s)} aria-label={`Delete ${s.name}`} className="text-muted-foreground hover:text-danger">
                        <Trash2 />
                      </Button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <SavedSearchFormDialog open={!!dialog} mode={dialog} onClose={() => setDialog(null)} />
      <ConfirmationDialog
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete saved search?"
        description={`“${deleting?.name ?? ""}” and its schedule will be removed. This cannot be undone.`}
        confirmText="Delete"
        variant="destructive"
        isLoading={deleteSearch.isPending}
        onConfirm={() => deleting && deleteSearch.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
      />
    </section>
  );
};
