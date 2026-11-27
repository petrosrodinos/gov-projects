import { useEffect, useMemo, useState, type FC } from "react";
import { AlertTriangle, BookmarkPlus, LayoutGrid, ListFilter, Rows3, Search, SlidersHorizontal, Target } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { CpvPicker } from "@/components/ui/cpv-picker";
import { countConditions } from "@/components/ui/filter-builder";
import { EmptyState } from "@/components/ui/empty-state";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { CardGridSkeleton, TableSkeleton } from "@/components/ui/table-skeleton";
import { OpportunitySortOptions } from "@/config/constants/dropdowns/procurement/workflow-form.options";
import { OpportunityViewOptions } from "@/config/constants/dropdowns/procurement/opportunity-filter.options";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useGetOpportunities } from "@/features/opportunities/hooks/use-opportunities";
import { useGetProjects } from "@/features/projects/hooks/use-projects";
import { useCpvLabels } from "@/features/reference/hooks/use-reference";
import { getCpvChildren, searchCpv } from "@/features/reference/services/reference.services";
import type { OpportunitySortKey } from "@/features/opportunities/interfaces/opportunities.interfaces";
import { SavedSearchFormDialog } from "@/pages/saved-searches/components/saved-search-form-dialog";
import { useOpportunitySearch } from "./hooks/use-opportunity-search";
import { activeFilterCount, toOpportunityApiQuery, toOpportunitySavedQuery } from "./utils/opportunity-search-params";
import { OpportunityQuickFilters } from "./components/opportunity-quick-filters";
import { AdvancedFilterSheet } from "./components/advanced-filter-sheet";
import { AppliedFilterChips } from "./components/applied-filter-chips";
import { OpportunityCard } from "./components/opportunity-card";
import { OpportunityTable } from "./components/opportunity-table";
import { useCanEdit } from "./hooks/use-can-edit";

const VIEW_ICONS = { cards: LayoutGrid, table: Rows3 } as const;

const OpportunitiesPage: FC = () => {
  const { state, update, clearFilters } = useOpportunitySearch();
  const canEdit = useCanEdit();
  const [searchDraft, setSearchDraft] = useState(state.q);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);

  // Keep the input in sync with external URL changes (command palette, saved searches, chips).
  useEffect(() => setSearchDraft(state.q), [state.q]);
  useEffect(() => {
    if (searchDraft === state.q) return;
    const t = setTimeout(() => update({ q: searchDraft }), 350);
    return () => clearTimeout(t);
  }, [searchDraft, state.q, update]);

  const apiQuery = useMemo(() => toOpportunityApiQuery(state), [state]);
  const { data, isPending, isError, error, refetch, isFetching } = useGetOpportunities(apiQuery);
  const { data: projects = [] } = useGetProjects();

  const allCodes = useMemo(() => Array.from(new Set([...state.cpv, ...(data?.data ?? []).flatMap((o) => o.cpv_codes.slice(0, 2))])), [data, state.cpv]);
  const { data: cpvLabels } = useCpvLabels(allCodes);

  const saveMode = useMemo(
    () => (saveOpen ? { type: "create" as const, scope: "opportunities" as const, query: toOpportunitySavedQuery(state), defaultProjectId: state.projectId, defaultName: state.q.trim() || undefined } : null),
    // Snapshot the criteria when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [saveOpen],
  );

  const filterCount = activeFilterCount(state);
  const advancedCount = state.filter ? countConditions(state.filter) : 0;
  const items = data?.data ?? [];
  const total = data?.pagination.total ?? 0;

  const searchInput = (id: string) => (
    <div className="relative min-w-0 flex-1">
      <Label htmlFor={id} className="sr-only">
        Search opportunities
      </Label>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input id={id} type="search" value={searchDraft} onChange={(e) => setSearchDraft(e.target.value)} placeholder="Title, authority, reference no…" className="h-9 bg-card pl-9" />
    </div>
  );

  return (
    <PageContainer>
      <PageHeader
        title="Opportunities"
        description="Search public procurement competitions across official sources. Status, deadlines and values come from the official records."
        actions={
          canEdit && (
            <Button variant="outline" onClick={() => setSaveOpen(true)}>
              <BookmarkPlus /> Save as search
            </Button>
          )
        }
      />

      {/* Desktop filter bar */}
      <div className="hidden space-y-3 rounded-lg border border-border bg-surface-soft p-3 md:block">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex min-w-[240px] flex-1">{searchInput("opp-search")}</div>
          <Button variant="outline" className={cn("h-9", advancedCount > 0 && "border-primary text-primary")} onClick={() => setAdvancedOpen(true)}>
            <SlidersHorizontal /> Advanced{advancedCount > 0 ? ` (${advancedCount})` : ""}
          </Button>
        </div>
        <OpportunityQuickFilters layout="bar" state={state} update={update} projects={projects} cpvLabels={cpvLabels} />
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-caption font-medium text-muted-foreground">CPV</span>
          <CpvPicker value={state.cpv} onChange={(cpv) => update({ cpv })} search={searchCpv} loadChildren={getCpvChildren} labels={cpvLabels} placeholder="Add CPV" />
        </div>
      </div>

      {/* Mobile filter bar */}
      <div className="flex items-center gap-2 md:hidden">
        {searchInput("opp-search-mobile")}
        <Button variant="outline" className="h-10 shrink-0" onClick={() => setMobileFiltersOpen(true)} aria-label={`Filters, ${filterCount} active`}>
          <ListFilter /> Filters{filterCount > 0 ? ` (${filterCount})` : ""}
        </Button>
      </div>

      <AppliedFilterChips state={state} update={update} onClearAll={clearFilters} projects={projects} onOpenAdvanced={() => setAdvancedOpen(true)} />

      <section aria-label="Results" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[13px] text-muted-foreground" aria-live="polite">
            {isPending ? " " : `${formatNumber(total)} ${total === 1 ? "opportunity" : "opportunities"}`}
            {isFetching && !isPending && <span className="ml-2 text-caption">Updating…</span>}
          </p>
          <div className="flex items-center gap-2">
            <Select value={state.orderBy} onValueChange={(v) => update({ orderBy: v as OpportunitySortKey })}>
              <SelectTrigger className="h-9 w-[160px]" aria-label="Sort by">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {OpportunitySortOptions.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    Sort: {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="hidden rounded-md border border-input bg-card p-0.5 md:inline-flex" role="radiogroup" aria-label="View">
              {OpportunityViewOptions.map((o) => {
                const Icon = VIEW_ICONS[o.id];
                const active = state.view === o.id;
                return (
                  <button
                    key={o.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    aria-label={`${o.label} view`}
                    onClick={() => update({ view: o.id }, { keepPage: true })}
                    className={cn("inline-flex h-8 items-center gap-1.5 rounded-sm px-2.5 text-xs font-medium", active ? "bg-primary-soft text-primary" : "text-muted-foreground hover:text-foreground")}
                  >
                    <Icon className="size-4" /> {o.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {isPending ? (
          state.view === "table" ? (
            <>
              <TableSkeleton rows={10} className="hidden md:flex" />
              <CardGridSkeleton count={4} className="md:hidden" />
            </>
          ) : (
            <CardGridSkeleton count={6} />
          )
        ) : isError ? (
          <div className="rounded-lg border border-border bg-card">
            <EmptyState icon={AlertTriangle} title="Could not load opportunities" description={error?.message} action={<Button onClick={() => refetch()}>Try again</Button>} />
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-lg border border-border bg-card">
            <EmptyState
              icon={Target}
              title="No opportunities match these filters"
              description="Try widening the status, budget or deadline filters, or remove some CPV codes."
              action={
                filterCount > 0 ? (
                  <Button variant="outline" onClick={clearFilters}>
                    Clear filters
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <>
            {state.view === "table" ? (
              <>
                <div className="hidden md:block">
                  <OpportunityTable items={items} cpvLabels={cpvLabels} />
                </div>
                <div className="grid gap-4 md:hidden">
                  {items.map((item) => (
                    <OpportunityCard key={item.id} item={item} cpvLabels={cpvLabels} />
                  ))}
                </div>
              </>
            ) : (
              <div className="grid gap-4 xl:grid-cols-2">
                {items.map((item) => (
                  <OpportunityCard key={item.id} item={item} cpvLabels={cpvLabels} />
                ))}
              </div>
            )}
            {data && (
              <PaginationBar
                page={data.pagination.page}
                totalPages={data.pagination.total_pages}
                total={data.pagination.total}
                limit={data.pagination.limit}
                onPageChange={(page) => {
                  update({ page });
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                onLimitChange={(limit) => update({ limit })}
              />
            )}
          </>
        )}
      </section>

      <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
        <SheetContent side="bottom" className="flex max-h-[90vh] flex-col gap-0 rounded-t-xl p-0">
          <SheetHeader className="border-b border-border px-4 py-3 text-left">
            <SheetTitle>Filters</SheetTitle>
            <SheetDescription>Results update as you change filters.</SheetDescription>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto px-4 py-4">
            <OpportunityQuickFilters layout="stacked" state={state} update={update} projects={projects} cpvLabels={cpvLabels} />
            <Button
              variant="outline"
              className="mt-4 h-10 w-full"
              onClick={() => {
                setMobileFiltersOpen(false);
                setAdvancedOpen(true);
              }}
            >
              <SlidersHorizontal /> Advanced filters{advancedCount > 0 ? ` (${advancedCount})` : ""}
            </Button>
          </div>
          <SheetFooter className="flex-row gap-2 border-t border-border px-4 py-3">
            <Button variant="ghost" className="h-10 flex-1" onClick={clearFilters}>
              Clear all
            </Button>
            <Button className="h-10 flex-1" onClick={() => setMobileFiltersOpen(false)}>
              Show {formatNumber(total)} results
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <AdvancedFilterSheet open={advancedOpen} onOpenChange={setAdvancedOpen} value={state.filter} onApply={(filter) => update({ filter })} cpvLabels={cpvLabels} />

      <SavedSearchFormDialog
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        mode={saveMode}
      />
    </PageContainer>
  );
};

export default OpportunitiesPage;
