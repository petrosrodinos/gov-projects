import { useMemo, useState, type FC } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, Bell, BellOff, Bookmark, Globe, Lock, MoreHorizontal, Pencil, Play, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChip } from "@/components/ui/filter-chip";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import { Routes } from "@/routes/routes";
import { formatDateTime, formatNumber, formatRelative } from "@/lib/format";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { useAuthStore } from "@/stores/auth";
import { useOrganizationStore } from "@/stores/organization";
import { hasOrgRole } from "@/features/organizations/interfaces/organizations.interfaces";
import { SavedSearchScopeFormOptions, ScheduleFrequencyFormOptions, SearchVisibilityFormOptions } from "@/config/constants/dropdowns/notifications/notification-form.options";
import { useDeleteSavedSearch, useGetSavedSearches, useRunSavedSearch } from "@/features/saved-searches/hooks/use-saved-searches";
import type { SavedSearch } from "@/features/saved-searches/interfaces/saved-searches.interfaces";
import { SavedSearchFormDialog } from "@/pages/saved-searches/components/saved-search-form-dialog";
import { savedSearchUrl, summarizeSavedQuery } from "@/pages/saved-searches/utils/saved-search-query";

type Filter = "all" | "mine" | "shared";

/** The "Searches" tab of the Saved page: reusable searches the team can run, schedule and be notified about. */
export const SavedSearchesTab: FC = () => {
  const navigate = useNavigate();
  const { data, isPending, isError, error, refetch } = useGetSavedSearches();
  const run = useRunSavedSearch();
  const remove = useDeleteSavedSearch();
  const userId = useAuthStore((s) => s.user_uuid);
  const role = useOrganizationStore((s) => s.role);
  const isAdmin = hasOrgRole(role, "ADMIN");
  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<SavedSearch | null>(null);
  const [deleting, setDeleting] = useState<SavedSearch | null>(null);

  const editMode = useMemo(() => (editing ? { type: "edit" as const, search: editing } : null), [editing]);
  const searches = (data ?? []).filter((s) => (filter === "mine" ? s.created_by_id === userId : filter === "shared" ? s.created_by_id !== userId : true));
  const canModify = (s: SavedSearch) => s.created_by_id === userId || isAdmin;
  const open = (s: SavedSearch) => navigate(savedSearchUrl(s.scope, s.query));

  const renderActions = (s: SavedSearch) => (
    <div className="flex items-center justify-end gap-1">
      <Button type="button" size="sm" variant="outline" onClick={() => open(s)}>
        <Play /> Open
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`More actions for ${s.name}`}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem disabled={run.isPending} onSelect={() => run.mutate({ id: s.id, limit: 1 })}>
            <RefreshCw className="size-4" /> Run now &amp; update count
          </DropdownMenuItem>
          {canModify(s) && (
            <>
              <DropdownMenuItem onSelect={() => setEditing(s)}>
                <Pencil className="size-4" /> Edit
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setDeleting(s)}>
                <Trash2 className="size-4" /> Delete
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  const renderMeta = (s: SavedSearch) => (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted-foreground">
      <span className="inline-flex items-center gap-1">
        {s.visibility === "ORGANIZATION" ? <Globe className="size-3" aria-hidden /> : <Lock className="size-3" aria-hidden />}
        {getDropdownOptionLabel(SearchVisibilityFormOptions, s.visibility)}
      </span>
      <span className="inline-flex items-center gap-1">
        {s.notify ? <Bell className="size-3" aria-hidden /> : <BellOff className="size-3" aria-hidden />}
        {s.notify ? "Notifies" : "No notifications"}
      </span>
    </span>
  );

  const renderLastRun = (s: SavedSearch) =>
    s.last_run_at ? (
      <span className="text-[13px]">
        <span className="font-medium tabular-nums">{formatNumber(s.last_result_count ?? 0)}</span> results
        <span className="block text-caption text-muted-foreground" title={formatDateTime(s.last_run_at) ?? undefined}>
          {formatRelative(s.last_run_at)}
        </span>
      </span>
    ) : (
      <span className="text-caption text-muted-foreground">Never run</span>
    );

  const renderCriteria = (s: SavedSearch) => {
    const chips = summarizeSavedQuery(s.scope, s.query, s.project ? { [s.project.id]: s.project.name } : {});
    return chips.length ? (
      <div className="mt-1 flex flex-wrap gap-1">
        {chips.slice(0, 4).map((c) => (
          <FilterChip key={c} label={c} className="py-0.5 text-[11px]" />
        ))}
        {chips.length > 4 && <span className="text-caption text-muted-foreground">+{chips.length - 4}</span>}
      </div>
    ) : (
      <p className="mt-1 text-caption text-muted-foreground">No filters</p>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-[13px] text-muted-foreground">Reusable searches you and your team can run any time, on a schedule, with notifications for new results.</p>
        <Button asChild variant="outline">
          <Link to={Routes.opportunities.root}>
            <Bookmark /> Create from opportunity search
          </Link>
        </Button>
      </div>

      <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="mine">Mine</TabsTrigger>
          <TabsTrigger value="shared">Shared with me</TabsTrigger>
        </TabsList>
      </Tabs>

      {isPending ? (
        <TableSkeleton rows={5} />
      ) : isError ? (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState icon={AlertTriangle} title="Could not load saved searches" description={error?.message} action={<Button onClick={() => refetch()}>Try again</Button>} />
        </div>
      ) : !searches.length ? (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState
            icon={Bookmark}
            title={filter === "shared" ? "Nothing shared with you yet" : "No saved searches yet"}
            description="Set up filters on the Opportunities page and choose “Save as search” to reuse them and get notified about new results."
            action={
              <Button asChild>
                <Link to={Routes.opportunities.root}>Go to opportunities</Link>
              </Button>
            }
          />
        </div>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-lg border border-border bg-card md:block">
            <Table className="min-w-[900px]">
              <TableHeader className="bg-surface-soft">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-[38%]">Search</TableHead>
                  <TableHead>Scope</TableHead>
                  <TableHead>Schedule</TableHead>
                  <TableHead>Owner</TableHead>
                  <TableHead>Last run</TableHead>
                  <TableHead className="w-[150px]">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {searches.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="align-top">
                      <button type="button" onClick={() => open(s)} className="text-left text-[13px] font-medium text-foreground hover:text-primary hover:underline">
                        {s.name}
                      </button>
                      {s.description && <p className="line-clamp-1 text-caption text-muted-foreground">{s.description}</p>}
                      {s.project && (
                        <Link to={Routes.projects.detail(s.project.id)} className="text-caption text-primary hover:underline">
                          {s.project.name}
                        </Link>
                      )}
                      {renderCriteria(s)}
                    </TableCell>
                    <TableCell className="align-top text-[13px]">{getDropdownOptionLabel(SavedSearchScopeFormOptions, s.scope)}</TableCell>
                    <TableCell className="align-top">
                      <span className="text-[13px]">{getDropdownOptionLabel(ScheduleFrequencyFormOptions, s.schedule)}</span>
                      {renderMeta(s)}
                    </TableCell>
                    <TableCell className="align-top text-[13px]">{s.created_by_id === userId ? "You" : (s.created_by?.full_name ?? s.created_by?.email ?? "Teammate")}</TableCell>
                    <TableCell className="align-top">
                      {renderLastRun(s)}
                    </TableCell>
                    <TableCell className="align-top">
                      {renderActions(s)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <ul className="grid gap-3 md:hidden">
            {searches.map((s) => (
              <li key={s.id} className="space-y-2 rounded-lg border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-card-title">{s.name}</p>
                    <p className="text-caption text-muted-foreground">
                      {getDropdownOptionLabel(SavedSearchScopeFormOptions, s.scope)} · {getDropdownOptionLabel(ScheduleFrequencyFormOptions, s.schedule)}
                      {s.project && ` · ${s.project.name}`}
                    </p>
                  </div>
                  {renderLastRun(s)}
                </div>
                {renderCriteria(s)}
                {renderMeta(s)}
                {renderActions(s)}
              </li>
            ))}
          </ul>
        </>
      )}

      <SavedSearchFormDialog open={!!editing} onClose={() => setEditing(null)} mode={editMode} />
      <ConfirmationDialog
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete saved search?"
        description={deleting ? `“${deleting.name}” will be removed for everyone it is shared with. Scheduled runs and notifications stop.` : ""}
        confirmText="Delete"
        variant="destructive"
        isLoading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
      />
    </div>
  );
};
