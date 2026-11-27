import { useState, type FC, type KeyboardEvent } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import { SourceFilterOptions } from "@/config/constants/dropdowns/admin/source-filter.options";
import { SyncStatusFilterOptions } from "@/config/constants/dropdowns/admin/sync-status-filter.options";
import { getSyncJobTypeLabel } from "@/config/constants/dropdowns/admin/sync-job-type-form.options";
import { getSyncTriggerLabel } from "@/config/constants/dropdowns/admin/sync-trigger.options";
import { useGetSyncJobs } from "@/features/admin/hooks/use-admin";
import type { SyncJobWithSource, SyncStatus } from "@/features/admin/interfaces/admin.interfaces";
import { formatDateTime, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AdminPageShell } from "@/pages/admin/components/admin-page-shell";
import { Never, QueryError, SyncStatusBadge, TableCard } from "@/pages/admin/components/admin-ui";
import { FilterSelect } from "@/pages/admin/components/filter-select";
import { SyncJobSheet } from "@/pages/admin/components/sync-job-sheet";
import { formatDurationMs, formatInt } from "@/pages/admin/utils/admin-format.utils";

const NUMERIC_COLUMNS = [
  { key: "records_fetched", label: "Fetched" },
  { key: "records_created", label: "Created" },
  { key: "records_updated", label: "Updated" },
  { key: "records_skipped", label: "Skipped" },
  { key: "records_failed", label: "Failed" },
] as const;

const AdminSyncJobsPage: FC = () => {
  const [source, setSource] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [selected, setSelected] = useState<SyncJobWithSource | null>(null);

  const { data, isPending, isError, error, refetch, isFetching } = useGetSyncJobs({
    page,
    limit,
    source: source === "all" ? undefined : source,
    status: status === "all" ? undefined : (status as SyncStatus),
  });

  const onRowKey = (e: KeyboardEvent, job: SyncJobWithSource) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setSelected(job);
    }
  };

  const hasFilters = source !== "all" || status !== "all";

  return (
    <AdminPageShell
      title="Sync jobs"
      description="Every scheduled and manual synchronization run, with record counts and errors."
      actions={
        <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw className={isFetching ? "animate-spin" : undefined} /> Refresh
        </Button>
      }
    >
      <div className="flex flex-col gap-2 rounded-lg border border-border bg-surface-soft p-3 sm:flex-row sm:items-center">
        <FilterSelect
          ariaLabel="Filter by source"
          value={source}
          options={SourceFilterOptions}
          onChange={(v) => {
            setSource(v);
            setPage(1);
          }}
        />
        <FilterSelect
          ariaLabel="Filter by status"
          value={status}
          options={SyncStatusFilterOptions}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
        />
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSource("all");
              setStatus("all");
              setPage(1);
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      {isPending ? (
        <TableSkeleton rows={10} />
      ) : isError ? (
        <QueryError message={error.message} onRetry={() => refetch()} />
      ) : (
        <TableCard
          footer={
            data.pagination.total > 0 && (
              <PaginationBar
                page={data.pagination.page}
                totalPages={data.pagination.total_pages}
                total={data.pagination.total}
                limit={data.pagination.limit}
                onPageChange={setPage}
                onLimitChange={(l) => {
                  setLimit(l);
                  setPage(1);
                }}
              />
            )
          }
        >
          {data.data.length === 0 ? (
            <EmptyState icon={RefreshCw} title={hasFilters ? "No jobs match these filters" : "No sync jobs yet"} description={hasFilters ? "Try another source or status." : "Jobs appear here once the scheduler or an admin starts a synchronization."} />
          ) : (
            <Table className={cn("min-w-[1100px]", isFetching && "opacity-90")}>
              <TableHeader className="bg-surface-soft">
                <TableRow>
                  <TableHead className="sticky left-0 z-10 bg-surface-soft">Source</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Triggered by</TableHead>
                  <TableHead>Started</TableHead>
                  <TableHead className="text-right">Duration</TableHead>
                  {NUMERIC_COLUMNS.map((c) => (
                    <TableHead key={c.key} className="text-right">
                      {c.label}
                    </TableHead>
                  ))}
                  <TableHead className="min-w-[220px]">Error</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.map((job) => (
                  <TableRow
                    key={job.id}
                    tabIndex={0}
                    role="button"
                    aria-label={`View sync job ${job.source.name} ${formatDateTime(job.created_at) ?? ""}`}
                    onClick={() => setSelected(job)}
                    onKeyDown={(e) => onRowKey(e, job)}
                    className="group cursor-pointer focus-visible:bg-surface-soft focus-visible:outline-none"
                  >
                    <TableCell className="sticky left-0 z-10 bg-card group-hover:bg-muted/50">
                      <div className="text-[13px] font-medium text-foreground">{job.source.name}</div>
                      <div className="font-mono text-[11px] text-muted-foreground">
                        {job.source.code}
                        {job.dataset ? ` · ${job.dataset}` : ""}
                      </div>
                    </TableCell>
                    <TableCell className="text-[13px]">{getSyncJobTypeLabel(job.job_type)}</TableCell>
                    <TableCell>
                      <SyncStatusBadge status={job.status} />
                    </TableCell>
                    <TableCell className="text-[13px]">{getSyncTriggerLabel(job.triggered_by)}</TableCell>
                    <TableCell className="text-[13px] whitespace-nowrap tabular-nums" title={formatDateTime(job.started_at ?? job.created_at) ?? undefined}>
                      {job.started_at ? formatRelative(job.started_at) : <Never label="Not started" />}
                    </TableCell>
                    <TableCell className="text-right text-[13px] tabular-nums whitespace-nowrap">{formatDurationMs(job.duration_ms) ?? <Never label="—" />}</TableCell>
                    {NUMERIC_COLUMNS.map((c) => (
                      <TableCell key={c.key} className={cn("text-right text-[13px] tabular-nums", c.key === "records_failed" && job.records_failed > 0 && "text-danger")}>
                        {formatInt(job[c.key])}
                      </TableCell>
                    ))}
                    <TableCell className="max-w-[320px]">
                      {job.error ? (
                        <span className="line-clamp-2 text-[12px] break-words text-danger" title={job.error}>
                          {job.error}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TableCard>
      )}

      <SyncJobSheet job={selected} onClose={() => setSelected(null)} />
    </AdminPageShell>
  );
};

export default AdminSyncJobsPage;
