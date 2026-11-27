import { useState, type FC, type KeyboardEvent } from "react";
import { AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import { SourceFilterOptions } from "@/config/constants/dropdowns/admin/source-filter.options";
import { useGetIntegrationErrors } from "@/features/admin/hooks/use-admin";
import type { IntegrationError } from "@/features/admin/interfaces/admin.interfaces";
import { formatDateTime, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AdminPageShell } from "@/pages/admin/components/admin-page-shell";
import { DetailRow, JsonBlock, QueryError, TableCard } from "@/pages/admin/components/admin-ui";
import { FilterSelect } from "@/pages/admin/components/filter-select";

const httpTone = (status: number | null) => (status === null ? "text-muted-foreground" : status >= 500 ? "text-danger" : status >= 400 ? "text-warning" : "text-foreground");

const AdminErrorsPage: FC = () => {
  const [source, setSource] = useState("all");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [selected, setSelected] = useState<IntegrationError | null>(null);

  const { data, isPending, isError, error, refetch, isFetching } = useGetIntegrationErrors({ page, limit, source: source === "all" ? undefined : source });

  const onRowKey = (e: KeyboardEvent, row: IntegrationError) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setSelected(row);
    }
  };

  return (
    <AdminPageShell
      title="Integration errors"
      description="Inspect synchronization and request errors reported by source adapters."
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
            <EmptyState icon={CheckCircle2} title="No integration errors" description={source === "all" ? "Source adapters have not reported any errors." : "This source has not reported any errors."} />
          ) : (
            <Table className="min-w-[860px]">
              <TableHeader className="bg-surface-soft">
                <TableRow>
                  <TableHead className="w-[150px]">Time</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Endpoint</TableHead>
                  <TableHead className="text-right">HTTP</TableHead>
                  <TableHead className="min-w-[280px]">Message</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.map((row) => (
                  <TableRow
                    key={row.id}
                    tabIndex={0}
                    role="button"
                    aria-label={`View error details: ${row.message}`}
                    onClick={() => setSelected(row)}
                    onKeyDown={(e) => onRowKey(e, row)}
                    className="cursor-pointer align-top focus-visible:bg-surface-soft focus-visible:outline-none"
                  >
                    <TableCell className="text-[13px] whitespace-nowrap tabular-nums" title={formatDateTime(row.created_at) ?? undefined}>
                      <div>{formatDateTime(row.created_at)}</div>
                      <div className="text-caption text-muted-foreground">{formatRelative(row.created_at)}</div>
                    </TableCell>
                    <TableCell>
                      <div className="text-[13px] font-medium">{row.source.name}</div>
                      <div className="font-mono text-[11px] text-muted-foreground">{row.source.code}</div>
                    </TableCell>
                    <TableCell className="max-w-[260px]">
                      {row.endpoint ? <code className="line-clamp-2 font-mono text-[12px] break-all">{row.endpoint}</code> : <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell className={cn("text-right font-mono text-[12px] tabular-nums", httpTone(row.http_status))}>{row.http_status ?? "—"}</TableCell>
                    <TableCell>
                      <span className="line-clamp-2 text-[13px] break-words" title={row.message}>
                        {row.message}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TableCard>
      )}

      <Sheet open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {selected && (
            <div className="space-y-6">
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2">
                  <AlertTriangle className="size-4 text-danger" aria-hidden /> Integration error
                </SheetTitle>
                <SheetDescription>
                  {selected.source.name} · {formatDateTime(selected.created_at)}
                </SheetDescription>
              </SheetHeader>
              <dl className="divide-y divide-border">
                <DetailRow label="Source">
                  <span className="font-mono text-[12px]">{selected.source.code}</span>
                </DetailRow>
                <DetailRow label="HTTP status">
                  <span className={cn("font-mono text-[12px]", httpTone(selected.http_status))}>{selected.http_status ?? "—"}</span>
                </DetailRow>
                <DetailRow label="Endpoint">
                  <span className="font-mono text-[12px] break-all">{selected.endpoint ?? "—"}</span>
                </DetailRow>
                {selected.sync_job_id && (
                  <DetailRow label="Sync job">
                    <span className="font-mono text-[12px] break-all">{selected.sync_job_id}</span>
                  </DetailRow>
                )}
              </dl>
              <section className="space-y-2">
                <h3 className="text-overline text-muted-foreground">Message</h3>
                <p className="rounded-md border border-danger/25 bg-danger-soft p-3 text-[13px] break-words whitespace-pre-wrap text-danger">{selected.message}</p>
              </section>
              <section className="space-y-2">
                <h3 className="text-overline text-muted-foreground">Details</h3>
                <JsonBlock value={selected.details} emptyLabel="No additional details" className="max-h-[50vh]" />
              </section>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </AdminPageShell>
  );
};

export default AdminErrorsPage;
