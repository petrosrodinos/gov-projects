import { useState, type FC, type ReactNode } from "react";
import { AlertTriangle, Pause, Pencil, Play, RotateCcw, Trash2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useBackfillAction, useDeleteBackfill, useGetBackfill, useGetBackfillDays } from "@/features/admin/hooks/use-backfills";
import { BACKFILL_RELINK_PHASE, BackfillActions, BackfillStatuses, type BackfillDatasetState, type BackfillRunDetail } from "@/features/admin/interfaces/backfill.interfaces";
import { formatDate, formatDateTime, formatNumber, formatRelative } from "@/lib/format";
import { BackfillFormDialog } from "./backfill-form-dialog";
import { BackfillStatusBadge, datasetLabel, datasetPace, datasetPercent, humanDuration, runPercent } from "./backfill-ui";

const Stat: FC<{ label: string; value: ReactNode; hint?: ReactNode }> = ({ label, value, hint }) => (
  <div className="rounded-md border border-border bg-card px-3 py-2">
    <p className="text-[12px] text-muted-foreground">{label}</p>
    <p className="text-[18px] font-semibold tabular-nums">{value}</p>
    {hint && <p className="text-[12px] text-muted-foreground">{hint}</p>}
  </div>
);

const DatasetCard: FC<{ d: BackfillDatasetState; running: boolean }> = ({ d, running }) => {
  const percent = datasetPercent(d);
  const pace = running ? datasetPace(d) : null;
  const isRelink = d.dataset === BACKFILL_RELINK_PHASE;
  const unit = isRelink ? "records scanned" : "days";
  return (
    <div className="space-y-2 rounded-md border border-border bg-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-[14px] font-medium">{datasetLabel(d.dataset)}</h4>
        <BackfillStatusBadge status={d.status} />
      </div>
      <Progress value={percent} aria-label={`${datasetLabel(d.dataset)} progress`} />
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[12px] text-muted-foreground">
        <span className="tabular-nums">
          {formatNumber(d.days_done)} of {formatNumber(d.total_days)} {unit} · {percent}%
          {d.days_failed > 0 && <span className="text-danger"> · {formatNumber(d.days_failed)} failed</span>}
        </span>
        {running && d.status === BackfillStatuses.RUNNING && d.current_day && <span className="tabular-nums">Now: {formatDate(d.current_day)}</span>}
      </div>
      {pace && (
        <p className="text-[12px] tabular-nums text-muted-foreground">
          {pace.perHour.toFixed(1)} days/hour{pace.etaMs ? ` · about ${humanDuration(pace.etaMs)} left` : ""}
        </p>
      )}
      {isRelink ? (
        <p className="text-[12px] tabular-nums text-muted-foreground">{formatNumber(d.records_updated)} linked to a tender</p>
      ) : (
        <p className="text-[12px] tabular-nums text-muted-foreground">
          {formatNumber(d.records_created)} new · {formatNumber(d.records_updated)} updated · {formatNumber(d.records_skipped)} skipped · {formatNumber(d.records_failed)} failed · {formatNumber(d.requests_made)} requests
        </p>
      )}
      {d.last_error && <p className="rounded bg-danger/10 px-2 py-1 text-[12px] text-danger">{d.last_error}</p>}
    </div>
  );
};

const FailedDays: FC<{ run: BackfillRunDetail }> = ({ run }) => {
  const [scope, setScope] = useState("FAILED");
  const [dataset, setDataset] = useState("all");
  const [page, setPage] = useState(1);
  const days = useGetBackfillDays(run.id, { status: scope === "ALL" ? undefined : "FAILED", dataset: dataset === "all" ? undefined : dataset, page, limit: 10 });
  const rows = days.data?.data ?? [];
  const pagination = days.data?.pagination;

  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-overline text-muted-foreground">Processed days</h3>
        <div className="flex flex-wrap gap-2">
          <Select value={scope} onValueChange={(v) => { setScope(v); setPage(1); }}>
            <SelectTrigger aria-label="Day status" className="h-8 w-[130px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="FAILED">Failed only</SelectItem>
              <SelectItem value="ALL">All days</SelectItem>
            </SelectContent>
          </Select>
          <Select value={dataset} onValueChange={(v) => { setDataset(v); setPage(1); }}>
            <SelectTrigger aria-label="Dataset" className="h-8 w-[150px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All datasets</SelectItem>
              {run.datasets.map((d) => (
                <SelectItem key={d} value={d}>
                  {datasetLabel(d)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-md border border-border px-3 py-4 text-[13px] text-muted-foreground">{scope === "FAILED" ? "No failed days." : "No days processed yet."}</p>
      ) : (
        <div className="rounded-md border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Day</TableHead>
                <TableHead>Dataset</TableHead>
                <TableHead className="text-right">Records</TableHead>
                <TableHead className="text-right">Tries</TableHead>
                <TableHead>Result</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={`${r.dataset}-${r.day}`}>
                  <TableCell className="tabular-nums">{formatDate(r.day)}</TableCell>
                  <TableCell>{datasetLabel(r.dataset)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumber(r.records_fetched)}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.attempts}</TableCell>
                  <TableCell className={r.status === "FAILED" ? "max-w-[220px] truncate text-danger" : "text-success"} title={r.error ?? undefined}>
                    {r.status === "FAILED" ? (r.error ?? "Failed") : "Done"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {pagination && pagination.total_pages > 1 && (
        <div className="flex items-center justify-between text-[12px] text-muted-foreground">
          <span className="tabular-nums">
            Page {pagination.page} of {pagination.total_pages} · {formatNumber(pagination.total)} days
          </span>
          <div className="flex gap-1">
            <Button size="sm" variant="outline" disabled={!pagination.has_prev} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <Button size="sm" variant="outline" disabled={!pagination.has_next} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}
    </section>
  );
};

/** Live detail of one backfill: controls, overall and per-dataset progress, pace/ETA, failures. */
export const BackfillRunSheet: FC<{ runId: string | null; onClose: () => void }> = ({ runId, onClose }) => {
  const { data: run, isPending, isError, error } = useGetBackfill(runId);
  const action = useBackfillAction();
  const remove = useDeleteBackfill();
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<"cancel" | "delete" | null>(null);

  const status = run?.status;
  const isRunning = status === BackfillStatuses.RUNNING;
  const canStart = status === BackfillStatuses.PENDING || status === BackfillStatuses.PAUSED || status === BackfillStatuses.FAILED;
  const canEdit = status === BackfillStatuses.PENDING || status === BackfillStatuses.PAUSED;
  const canCancel = !!status && status !== BackfillStatuses.COMPLETED && status !== BackfillStatuses.CANCELLED;
  const canDelete = !!status && !isRunning;
  const act = (a: (typeof BackfillActions)[keyof typeof BackfillActions]) => run && action.mutate({ id: run.id, action: a });

  const elapsed = run?.started_at ? (run.finished_at ? new Date(run.finished_at).getTime() : Date.now()) - new Date(run.started_at).getTime() : null;
  const title = run ? (run.name ?? `${formatDate(run.date_from)} → ${formatDate(run.date_to)}`) : "Backfill";

  return (
    <>
      <Sheet open={!!runId} onOpenChange={(open) => !open && onClose()}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
          {isPending && <p className="text-[13px] text-muted-foreground">Loading…</p>}
          {isError && <p className="text-[13px] text-destructive">{error.message}</p>}
          {run && (
            <div className="space-y-6">
              <SheetHeader>
                <SheetTitle className="flex flex-wrap items-center gap-2">
                  {title} <BackfillStatusBadge status={run.status} />
                </SheetTitle>
                <SheetDescription>
                  {run.source.name} · {formatDate(run.date_from)} → {formatDate(run.date_to)} · {run.datasets.map(datasetLabel).join(", ")}
                </SheetDescription>
              </SheetHeader>

              {run.error && (
                <p className="flex items-start gap-2 rounded-md bg-warning/12 px-3 py-2 text-[13px]">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
                  {run.error}
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                {canStart && (
                  <Button size="sm" onClick={() => act(BackfillActions.START)} disabled={action.isPending}>
                    <Play /> {status === BackfillStatuses.PENDING ? "Start" : "Resume"}
                  </Button>
                )}
                {isRunning && (
                  <Button size="sm" variant="outline" onClick={() => run && action.mutate({ id: run.id, action: BackfillActions.PAUSE })} disabled={action.isPending}>
                    <Pause /> Pause
                  </Button>
                )}
                {canEdit && (
                  <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
                    <Pencil /> Edit config
                  </Button>
                )}
                {run.failed_days > 0 && status !== BackfillStatuses.CANCELLED && (
                  <Button size="sm" variant="outline" onClick={() => act(BackfillActions.RETRY_FAILED)} disabled={action.isPending}>
                    <RotateCcw /> Retry {formatNumber(run.failed_days)} failed day{run.failed_days === 1 ? "" : "s"}
                  </Button>
                )}
                {canCancel && (
                  <Button size="sm" variant="outline" onClick={() => setConfirm("cancel")}>
                    <XCircle /> Cancel run
                  </Button>
                )}
                {canDelete && (
                  <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setConfirm("delete")}>
                    <Trash2 /> Delete
                  </Button>
                )}
              </div>
              {isRunning && <p className="-mt-3 text-[12px] text-muted-foreground">Pause and cancel take effect at the end of the day currently being fetched (usually within a minute). Editing needs the run to be paused.</p>}

              <section className="space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-medium">Overall progress</span>
                    <span className="tabular-nums text-muted-foreground">{runPercent(run.dataset_state)}%</span>
                  </div>
                  <Progress value={runPercent(run.dataset_state)} aria-label="Overall progress" />
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <Stat label="Fetched" value={formatNumber(run.records_fetched)} />
                  <Stat label="New" value={formatNumber(run.records_created)} />
                  <Stat label="Updated" value={formatNumber(run.records_updated)} />
                  <Stat label="Failed" value={formatNumber(run.records_failed)} />
                  <Stat label="Skipped" value={formatNumber(run.records_skipped)} />
                  <Stat label="Requests" value={formatNumber(run.requests_made)} />
                  <Stat label="Elapsed" value={elapsed ? humanDuration(elapsed) : "—"} />
                  <Stat label="Last activity" value={<span className="text-[14px]">{formatRelative(run.last_activity_at) ?? "—"}</span>} />
                </div>
              </section>

              <section className="space-y-2">
                <h3 className="text-overline text-muted-foreground">Per dataset</h3>
                <div className="grid gap-3">
                  {run.dataset_state.map((d) => (
                    <DatasetCard key={d.id} d={d} running={isRunning} />
                  ))}
                </div>
              </section>

              <FailedDays run={run} />

              <section className="space-y-1 text-[12px] text-muted-foreground">
                <h3 className="text-overline">Configuration</h3>
                <p>
                  {run.newest_first ? "Newest day first" : "Oldest day first"} · {run.requests_per_minute}/min requested (API cap {run.platform_requests_per_minute}/min) · {run.slice_pages} requests per slice · {run.max_day_attempts} attempts per day ·{" "}
                  {run.relink_when_done ? "links records to tenders when finished" : "no relink step"}
                </p>
                <p>
                  Created {formatDateTime(run.created_at)}
                  {run.started_at ? ` · started ${formatDateTime(run.started_at)}` : ""}
                  {run.finished_at ? ` · finished ${formatDateTime(run.finished_at)}` : ""}
                </p>
              </section>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <BackfillFormDialog open={editing} onClose={() => setEditing(false)} run={run ?? null} platformLimit={run?.platform_requests_per_minute} />

      <ConfirmationDialog
        isOpen={confirm === "cancel"}
        onClose={() => setConfirm(null)}
        title="Cancel this backfill?"
        description="The run stops permanently. Records already imported are kept, but this run cannot be resumed; create a new one to continue."
        confirmText="Cancel run"
        variant="destructive"
        isLoading={action.isPending}
        onConfirm={() => run && action.mutate({ id: run.id, action: BackfillActions.CANCEL }, { onSettled: () => setConfirm(null) })}
      />
      <ConfirmationDialog
        isOpen={confirm === "delete"}
        onClose={() => setConfirm(null)}
        title="Delete this backfill?"
        description="Removes the run and its progress history. Imported records are not deleted."
        confirmText="Delete"
        variant="destructive"
        isLoading={remove.isPending}
        onConfirm={() =>
          run &&
          remove.mutate(run.id, {
            onSuccess: () => {
              setConfirm(null);
              onClose();
            },
            onSettled: () => setConfirm(null),
          })
        }
      />
    </>
  );
};
