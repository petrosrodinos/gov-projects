import { useState, type FC } from "react";
import { DatabaseZap, Plus, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Progress } from "@/components/ui/progress";
import { SectionCard } from "@/components/ui/section-card";
import { Skeleton } from "@/components/ui/skeleton";
import { useBackfillAction, useGetBackfillCoverage, useGetBackfills } from "@/features/admin/hooks/use-backfills";
import { BackfillActions, BackfillStatuses, type BackfillRun } from "@/features/admin/interfaces/backfill.interfaces";
import { formatDate, formatNumber, formatRelative } from "@/lib/format";
import { AdminPageShell } from "@/pages/admin/components/admin-page-shell";
import { QueryError } from "@/pages/admin/components/admin-ui";
import { BackfillFormDialog } from "@/pages/admin/components/backfill/backfill-form-dialog";
import { BackfillRunSheet } from "@/pages/admin/components/backfill/backfill-run-sheet";
import { BackfillStatusBadge, datasetLabel, runPercent } from "@/pages/admin/components/backfill/backfill-ui";
import { DataCoveragePanel } from "@/pages/admin/components/backfill/data-coverage-panel";

const RunRow: FC<{ run: BackfillRun; onOpen: (id: string) => void }> = ({ run, onOpen }) => {
  const action = useBackfillAction();
  const percent = runPercent(run.dataset_state);
  const running = run.status === BackfillStatuses.RUNNING;
  const canStart = run.status === BackfillStatuses.PENDING || run.status === BackfillStatuses.PAUSED || run.status === BackfillStatuses.FAILED;

  return (
    <li className="space-y-2 px-4 py-3 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" className="min-w-0 text-left" onClick={() => onOpen(run.id)}>
          <p className="truncate text-[14px] font-medium hover:underline">{run.name ?? `${formatDate(run.date_from)} → ${formatDate(run.date_to)}`}</p>
          <p className="text-[12px] text-muted-foreground">
            {run.source.name} · {formatDate(run.date_from)} → {formatDate(run.date_to)} · {run.datasets.map(datasetLabel).join(", ")}
          </p>
        </button>
        <div className="flex items-center gap-2">
          <BackfillStatusBadge status={run.status} />
          {canStart && (
            <Button size="sm" variant="outline" disabled={action.isPending} onClick={() => action.mutate({ id: run.id, action: BackfillActions.START })}>
              {run.status === BackfillStatuses.PENDING ? "Start" : "Resume"}
            </Button>
          )}
          {running && (
            <Button size="sm" variant="outline" disabled={action.isPending} onClick={() => action.mutate({ id: run.id, action: BackfillActions.PAUSE })}>
              Pause
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => onOpen(run.id)}>
            Details
          </Button>
        </div>
      </div>
      <Progress value={percent} aria-label={`Progress of ${run.name ?? "backfill"}`} />
      <p className="flex flex-wrap justify-between gap-x-4 text-[12px] tabular-nums text-muted-foreground">
        <span>
          {percent}% · {formatNumber(run.records_created)} new · {formatNumber(run.records_updated)} updated · {formatNumber(run.records_failed)} failed · {formatNumber(run.requests_made)} requests
        </span>
        <span>{running ? `active ${formatRelative(run.last_activity_at) ?? "just now"}` : run.finished_at ? `finished ${formatRelative(run.finished_at)}` : `created ${formatRelative(run.created_at)}`}</span>
      </p>
      {run.error && <p className="text-[12px] text-warning">{run.error}</p>}
    </li>
  );
};

const AdminBackfillPage: FC = () => {
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const runs = useGetBackfills(1);
  const coverage = useGetBackfillCoverage();

  const list = runs.data?.data ?? [];
  const anyRunning = list.some((r) => r.status === BackfillStatuses.RUNNING);

  return (
    <AdminPageShell
      title="Data backfill"
      description="Import historical records from the official sources, per dataset, with live progress. Runs are started manually, execute in the background on the API, and can be paused, edited and resumed."
      actions={
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => { runs.refetch(); coverage.refetch(); }} disabled={runs.isFetching}>
            <RefreshCw className={runs.isFetching ? "animate-spin" : undefined} /> Refresh
          </Button>
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus /> New backfill
          </Button>
        </div>
      }
    >
      <DataCoveragePanel />

      <SectionCard title="Backfill runs" description={anyRunning ? "A backfill is running. This list refreshes automatically." : "Create a run, then press Start. Only one run per source executes at a time."} flush>
        {runs.isPending ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : runs.isError ? (
          <QueryError message={runs.error.message} onRetry={() => runs.refetch()} className="m-4" />
        ) : list.length === 0 ? (
          <EmptyState icon={DatabaseZap} title="No backfills yet" description="Create one to import a historical window for tenders, awards, contracts, payments or requests." action={<Button onClick={() => setCreating(true)}><Plus /> New backfill</Button>} />
        ) : (
          <ul className="divide-y divide-border">
            {list.map((run) => (
              <RunRow key={run.id} run={run} onOpen={setOpenId} />
            ))}
          </ul>
        )}
      </SectionCard>

      <BackfillFormDialog open={creating} onClose={() => setCreating(false)} platformLimit={coverage.data?.platform_requests_per_minute} onCreated={setOpenId} />
      <BackfillRunSheet runId={openId} onClose={() => setOpenId(null)} />
    </AdminPageShell>
  );
};

export default AdminBackfillPage;
