import { useState, type FC } from "react";
import { CalendarClock, ExternalLink, Info, Layers, RefreshCw, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { CardGridSkeleton } from "@/components/ui/table-skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { environments } from "@/config/environments";
import { QueueCountOptions } from "@/config/constants/dropdowns/admin/queue-count.options";
import { QueueNameOptions } from "@/config/constants/dropdowns/admin/queue-name.options";
import { ApiRoutes } from "@/config/api/routes";
import { useGetQueues, useRetryFailedJobs } from "@/features/admin/hooks/use-admin";
import type { QueueStatus } from "@/features/admin/interfaces/admin.interfaces";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { formatDateTime, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AdminPageShell } from "@/pages/admin/components/admin-page-shell";
import { Never, QueryError } from "@/pages/admin/components/admin-ui";
import { formatInt } from "@/pages/admin/utils/admin-format.utils";

const COUNT_TONE: Record<string, string> = {
  active: "text-info",
  failed: "text-danger",
  delayed: "text-warning",
};

const QueueCard: FC<{ queue: QueueStatus; onRetry: (queue: QueueStatus) => void; retrying: boolean }> = ({ queue, onRetry, retrying }) => {
  const failed = queue.counts.failed ?? 0;
  return (
    <article className="flex min-w-0 flex-col rounded-lg border border-border bg-card" aria-labelledby={`queue-${queue.name}`}>
      <header className="flex flex-wrap items-start justify-between gap-2 px-5 pt-5">
        <div className="min-w-0">
          <h2 id={`queue-${queue.name}`} className="text-card-title">
            {getDropdownOptionLabel(QueueNameOptions, queue.name)}
          </h2>
          <p className="font-mono text-[11px] text-muted-foreground">{queue.name}</p>
        </div>
        <Button size="sm" variant="outline" disabled={failed === 0 || retrying} loading={retrying} onClick={() => onRetry(queue)}>
          <RotateCcw /> Retry failed
        </Button>
      </header>

      <dl className="grid grid-cols-3 gap-2 px-5 py-4 sm:grid-cols-5">
        {QueueCountOptions.map((c) => {
          const value = queue.counts[c.id] ?? 0;
          return (
            <div key={c.id} className="rounded-md bg-surface-soft px-3 py-2">
              <dt className="text-overline text-muted-foreground">{c.label}</dt>
              <dd className={cn("mt-0.5 text-[18px] font-semibold tabular-nums", value > 0 && COUNT_TONE[c.id])}>{formatInt(value)}</dd>
            </div>
          );
        })}
      </dl>

      <section className="border-t border-border px-5 py-4" aria-label="Job schedulers">
        <h3 className="mb-2 flex items-center gap-1.5 text-overline text-muted-foreground">
          <CalendarClock className="size-3.5" aria-hidden /> Job schedulers
        </h3>
        {queue.schedulers.length === 0 ? (
          <p className="text-caption italic text-muted-foreground">No repeatable jobs.</p>
        ) : (
          <div className="overflow-x-auto rounded-md border border-border">
            <Table className="min-w-[420px]">
              <TableHeader className="bg-surface-soft">
                <TableRow>
                  <TableHead>Scheduler</TableHead>
                  <TableHead>Pattern</TableHead>
                  <TableHead className="text-right">Next run</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {queue.schedulers.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-mono text-[12px] break-all">{s.id}</TableCell>
                    <TableCell className="font-mono text-[12px]">{s.pattern ?? "—"}</TableCell>
                    <TableCell className="text-right text-[13px] whitespace-nowrap tabular-nums" title={formatDateTime(s.next) ?? undefined}>
                      {s.next ? formatRelative(s.next) : <Never label="Not scheduled" />}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <section className="border-t border-border px-5 py-4" aria-label="Recent failures">
        <h3 className="mb-2 text-overline text-muted-foreground">Recent failures</h3>
        {queue.recent_failures.length === 0 ? (
          <p className="text-caption italic text-muted-foreground">No failed jobs.</p>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border">
            {queue.recent_failures.map((f, i) => (
              <li key={f.id ?? i} className="space-y-0.5 px-3 py-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[12px] font-medium text-foreground">{f.name}</span>
                  <span className="text-caption text-muted-foreground tabular-nums" title={formatDateTime(f.finished_on) ?? undefined}>
                    {f.attempts} attempt{f.attempts === 1 ? "" : "s"} · {f.finished_on ? formatRelative(f.finished_on) : "time unknown"}
                  </span>
                </div>
                {f.failed_reason && (
                  <p className="line-clamp-2 text-[12px] break-words text-danger" title={f.failed_reason}>
                    {f.failed_reason}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </article>
  );
};

const AdminQueuesPage: FC = () => {
  const { data: queues, isPending, isError, error, refetch, isFetching } = useGetQueues();
  const retry = useRetryFailedJobs();
  const [retrying, setRetrying] = useState<QueueStatus | null>(null);
  const bullBoardUrl = `${environments.API_URL.replace(/\/$/, "")}${ApiRoutes.admin.bullBoard}`;

  return (
    <AdminPageShell
      title="Queues"
      description="Background job queues: throughput, repeatable schedulers and recent failures."
      actions={
        <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw className={isFetching ? "animate-spin" : undefined} /> Refresh
        </Button>
      }
    >
      <div className="flex gap-2 rounded-md border border-info/25 bg-info-soft px-3 py-2 text-[13px] text-info">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        <p>
          For job-level inspection, Bull Board is also available on the API at{" "}
          <a href={bullBoardUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium underline underline-offset-2">
            {ApiRoutes.admin.bullBoard} <ExternalLink className="size-3" aria-hidden />
          </a>{" "}
          (protected by HTTP basic auth).
        </p>
      </div>

      {isPending ? (
        <CardGridSkeleton count={4} className="[&>*]:h-[360px]" />
      ) : isError ? (
        <QueryError message={error.message} onRetry={() => refetch()} />
      ) : queues.length === 0 ? (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState icon={Layers} title="No queues registered" />
        </div>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-2">
          {queues.map((q) => (
            <QueueCard key={q.name} queue={q} onRetry={setRetrying} retrying={retry.isPending && retry.variables === q.name} />
          ))}
        </div>
      )}

      <ConfirmationDialog
        isOpen={!!retrying}
        onClose={() => setRetrying(null)}
        title={`Retry failed jobs in ${retrying ? getDropdownOptionLabel(QueueNameOptions, retrying.name) : "queue"}?`}
        description={`Up to 100 most recent failed jobs (${formatInt(retrying?.counts.failed ?? 0)} currently failed) will be moved back to the waiting state and re-run.`}
        confirmText="Retry failed"
        isLoading={retry.isPending}
        onConfirm={() => retrying && retry.mutate(retrying.name, { onSettled: () => setRetrying(null) })}
      />
    </AdminPageShell>
  );
};

export default AdminQueuesPage;
