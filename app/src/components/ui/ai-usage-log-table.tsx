import { useEffect, useState, type FC, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Download, FilterX, Search, Sparkles } from "lucide-react";
import { AiUsageStatusBadge } from "@/components/ui/ai-usage-status-badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import { AiFeatureOptions } from "@/config/constants/dropdowns/ai-usage/ai-feature.options";
import { AiUsageStatusFilterOptions } from "@/config/constants/dropdowns/ai-usage/ai-usage-status.options";
import {
  AiUsageScopes,
  AiUsageSortFields,
  type AiUsageFacets,
  type AiUsageLog,
  type AiUsageLogFilters,
  type AiUsageLogPage,
  type AiUsageLogQuery,
  type AiUsageScope,
  type AiUsageSortField,
  type AiUsageStatus,
} from "@/features/ai-usage/interfaces/ai-usage.interfaces";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { formatDateTime, formatDurationMs, formatNumber, formatRelative, formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";

const ALL = "all";
const SEARCH_DEBOUNCE_MS = 350;
const FILTER_KEYS: (keyof AiUsageLogFilters)[] = ["search", "feature", "model", "status", "organization_id", "user_id", "from", "to"];

const hasActiveAiUsageFilters = (q: AiUsageLogFilters) => FILTER_KEYS.some((k) => !!q[k]);

const FilterSelect: FC<{ label: string; value: string | undefined; allLabel: string; options: { id: string; label: string }[]; onChange: (v: string | undefined) => void; className?: string }> = ({
  label,
  value,
  allLabel,
  options,
  onChange,
  className,
}) => (
  <Select value={value ?? ALL} onValueChange={(v) => onChange(v === ALL ? undefined : v)}>
    <SelectTrigger aria-label={label} className={cn("h-9 w-full bg-card", className)}>
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      <SelectItem value={ALL}>{allLabel}</SelectItem>
      {options.map((o) => (
        <SelectItem key={o.id} value={o.id}>
          {o.label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);

const SortHead: FC<{ field: AiUsageSortField; query: AiUsageLogQuery; onSort: (f: AiUsageSortField) => void; children: ReactNode; className?: string }> = ({ field, query, onSort, children, className }) => {
  const active = query.order_by === field;
  const Icon = !active ? ArrowUpDown : query.order === "asc" ? ArrowUp : ArrowDown;
  return (
    <TableHead className={className} aria-sort={active ? (query.order === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" onClick={() => onSort(field)} className={cn("inline-flex items-center gap-1 rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring", active && "text-foreground")}>
        {children}
        <Icon className={cn("size-3.5", !active && "opacity-50")} aria-hidden />
      </button>
    </TableHead>
  );
};

interface AiUsageLogTableProps {
  scope: AiUsageScope;
  query: AiUsageLogQuery;
  /** Filter changes reset to page 1; page/limit/sort changes are passed as-is. */
  onQueryChange: (patch: Partial<AiUsageLogQuery>) => void;
  data: AiUsageLogPage | undefined;
  loading: boolean;
  fetching?: boolean;
  error?: string | null;
  onRetry?: () => void;
  facets: AiUsageFacets | undefined;
  onExport: () => void;
  exporting?: boolean;
  onSelect: (log: AiUsageLog) => void;
  selectedId?: string | null;
}

/** Filterable, sortable, paginated per-call AI usage table with CSV export. */
export const AiUsageLogTable: FC<AiUsageLogTableProps> = ({ scope, query, onQueryChange, data, loading, fetching, error, onRetry, facets, onExport, exporting, onSelect, selectedId }) => {
  const platform = scope === AiUsageScopes.PLATFORM;
  const [searchDraft, setSearchDraft] = useState(query.search ?? "");

  // Keep the input in sync when filters are cleared or set from outside (drill-down).
  useEffect(() => setSearchDraft(query.search ?? ""), [query.search]);

  useEffect(() => {
    const next = searchDraft.trim() || undefined;
    if (next === (query.search || undefined)) return;
    const t = setTimeout(() => onQueryChange({ search: next, page: 1 }), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [searchDraft, query.search, onQueryChange]);

  const setFilter = (patch: Partial<AiUsageLogFilters>) => onQueryChange({ ...patch, page: 1 });
  const sort = (field: AiUsageSortField) => onQueryChange({ order_by: field, order: query.order_by === field && query.order === "desc" ? "asc" : "desc", page: 1 });
  const clearFilters = () => {
    setSearchDraft("");
    onQueryChange({ search: undefined, feature: undefined, model: undefined, status: undefined, organization_id: undefined, user_id: undefined, from: undefined, to: undefined, page: 1 });
  };
  const filtered = hasActiveAiUsageFilters(query);
  const rows = data?.data ?? [];
  const colSpan = platform ? 9 : 8;

  const featureOptions = (facets?.features ?? []).map((f) => ({ id: f, label: getDropdownOptionLabel(AiFeatureOptions, f) }));
  const modelOptions = (facets?.models ?? []).map((m) => ({ id: m, label: m }));
  const orgOptions = (facets?.organizations ?? []).filter((o) => o.id).map((o) => ({ id: o.id!, label: o.name }));
  const userOptions = (facets?.users ?? []).filter((u) => u.id).map((u) => ({ id: u.id!, label: u.full_name ? `${u.full_name} (${u.email})` : u.email }));

  return (
    <section className="min-w-0 overflow-hidden rounded-lg border border-border bg-card" aria-label="AI usage records">
      <header className="flex flex-col gap-3 border-b border-border px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-card-title">Usage records</h2>
            <p className="text-caption text-muted-foreground">Every AI call with its model, tokens, cost and outcome. Select a row for details.</p>
          </div>
          <div className="flex items-center gap-2">
            {filtered && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <FilterX /> Clear filters
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={onExport} disabled={exporting || !data?.pagination.total}>
              <Download /> {exporting ? "Exporting…" : "Export CSV"}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder={platform ? "Search user, organization, model or error" : "Search member, model or error"}
              aria-label="Search usage records"
              className="h-9 bg-card pl-9"
            />
          </div>
          <FilterSelect label="Filter by feature" value={query.feature} allLabel="All features" options={featureOptions} onChange={(v) => setFilter({ feature: v })} />
          <FilterSelect label="Filter by status" value={query.status} allLabel={AiUsageStatusFilterOptions[0].label} options={AiUsageStatusFilterOptions.slice(1)} onChange={(v) => setFilter({ status: v as AiUsageStatus | undefined })} />
          <FilterSelect label="Filter by model" value={query.model} allLabel="All models" options={modelOptions} onChange={(v) => setFilter({ model: v })} />
          {platform ? (
            <FilterSelect label="Filter by organization" value={query.organization_id} allLabel="All organizations" options={orgOptions} onChange={(v) => setFilter({ organization_id: v })} />
          ) : (
            <FilterSelect label="Filter by member" value={query.user_id} allLabel="All members" options={userOptions} onChange={(v) => setFilter({ user_id: v })} />
          )}
          <label className="flex items-center gap-2 text-[13px] text-muted-foreground">
            <span className="w-9 shrink-0">From</span>
            <Input type="date" value={query.from ?? ""} max={query.to} onChange={(e) => setFilter({ from: e.target.value || undefined })} aria-label="From date (UTC)" className="h-9 bg-card" />
          </label>
          <label className="flex items-center gap-2 text-[13px] text-muted-foreground">
            <span className="w-9 shrink-0">To</span>
            <Input type="date" value={query.to ?? ""} min={query.from} onChange={(e) => setFilter({ to: e.target.value || undefined })} aria-label="To date (UTC)" className="h-9 bg-card" />
          </label>
        </div>
      </header>

      {loading ? (
        <TableSkeleton rows={8} className="p-4" />
      ) : error ? (
        <EmptyState
          icon={Sparkles}
          title="Could not load usage records"
          description={error}
          action={
            onRetry && (
              <Button variant="outline" onClick={onRetry}>
                Try again
              </Button>
            )
          }
        />
      ) : (
        <div className={cn("overflow-x-auto transition-opacity", fetching && "opacity-70")}>
          <Table className={platform ? "min-w-[1080px]" : "min-w-[960px]"}>
            <TableHeader className="bg-surface-soft">
              <TableRow>
                <SortHead field={AiUsageSortFields.CREATED_AT} query={query} onSort={sort}>
                  Time
                </SortHead>
                <TableHead>Feature</TableHead>
                <TableHead>Model</TableHead>
                {platform && <TableHead>Organization</TableHead>}
                <TableHead>{platform ? "User" : "Member"}</TableHead>
                <TableHead>Status</TableHead>
                <SortHead field={AiUsageSortFields.INPUT_TOKENS} query={query} onSort={sort} className="text-right whitespace-nowrap">
                  Tokens in / out
                </SortHead>
                <SortHead field={AiUsageSortFields.COST} query={query} onSort={sort} className="text-right">
                  Cost
                </SortHead>
                <SortHead field={AiUsageSortFields.LATENCY} query={query} onSort={sort} className="text-right">
                  Latency
                </SortHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={colSpan} className="p-0">
                    <EmptyState icon={Sparkles} title={filtered ? "No records match these filters" : "No AI usage recorded yet"} description={filtered ? "Try widening the date range or clearing filters." : "AI calls appear here as soon as AI features are used."} />
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((r) => (
                  <TableRow
                    key={r.id}
                    tabIndex={0}
                    aria-selected={selectedId === r.id}
                    onClick={() => onSelect(r)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelect(r);
                      }
                    }}
                    className={cn("cursor-pointer focus-visible:bg-surface-soft focus-visible:outline-none", selectedId === r.id && "bg-ai-soft/50")}
                  >
                    <TableCell className="whitespace-nowrap">
                      <span className="block text-[13px] tabular-nums">{formatDateTime(r.created_at)}</span>
                      <span className="block text-caption text-muted-foreground">{formatRelative(r.created_at)}</span>
                    </TableCell>
                    <TableCell className="text-[13px]">
                      <span className="block font-medium">{getDropdownOptionLabel(AiFeatureOptions, r.feature)}</span>
                      {r.prompt_version && <span className="block font-code text-[11px] text-muted-foreground">{r.prompt_version}</span>}
                    </TableCell>
                    <TableCell className="font-code text-[12px] whitespace-nowrap">{r.model}</TableCell>
                    {platform && (
                      <TableCell className="max-w-[200px] text-[13px]">
                        <span className="block truncate" title={r.organization?.name}>
                          {r.organization?.name ?? <span className="italic text-muted-foreground">Platform</span>}
                        </span>
                      </TableCell>
                    )}
                    <TableCell className="max-w-[200px] text-[13px]">
                      {r.user ? (
                        <span className="block truncate" title={r.user.email}>
                          {r.user.full_name ?? r.user.email}
                        </span>
                      ) : (
                        <span className="italic text-muted-foreground">System</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <AiUsageStatusBadge status={r.status} />
                    </TableCell>
                    <TableCell className="text-right text-[13px] tabular-nums whitespace-nowrap">
                      {formatNumber(r.input_tokens)} <span className="text-muted-foreground">/</span> {formatNumber(r.output_tokens)}
                    </TableCell>
                    <TableCell className={cn("text-right text-[13px] tabular-nums whitespace-nowrap", r.cost > 0 ? "text-ai" : "text-muted-foreground")}>{formatUsd(r.cost)}</TableCell>
                    <TableCell className="text-right text-[13px] tabular-nums whitespace-nowrap">{formatDurationMs(r.latency_ms) ?? "—"}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {data && data.pagination.total > 0 && (
        <div className="border-t border-border px-4 py-3 sm:px-5">
          <PaginationBar
            page={data.pagination.page}
            totalPages={data.pagination.total_pages}
            total={data.pagination.total}
            limit={data.pagination.limit}
            onPageChange={(page) => onQueryChange({ page })}
            onLimitChange={(limit) => onQueryChange({ limit, page: 1 })}
          />
        </div>
      )}
    </section>
  );
};
