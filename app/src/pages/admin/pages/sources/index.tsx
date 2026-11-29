import { useState, type FC } from "react";
import { Database, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { CardGridSkeleton } from "@/components/ui/table-skeleton";
import { getSyncJobTypeLabel } from "@/config/constants/dropdowns/admin/sync-job-type-form.options";
import { useCheckSourceHealth, useGetAdminSources, useResetSourceCircuit, useTriggerSourceSync, useUpdateAdminSource } from "@/features/admin/hooks/use-admin";
import { SyncJobTypes, type AdminSource, type ManualSyncJobType } from "@/features/admin/interfaces/admin.interfaces";
import { formatDateTime } from "@/lib/format";
import { AdminPageShell } from "@/pages/admin/components/admin-page-shell";
import { QueryError } from "@/pages/admin/components/admin-ui";
import { BackfillPanel } from "@/pages/admin/components/backfill-panel";
import { SourceCard } from "@/pages/admin/components/source-card";

const AdminSourcesPage: FC = () => {
  const { data: sources, isPending, isError, error, refetch, isFetching } = useGetAdminSources();
  const updateSource = useUpdateAdminSource();
  const triggerSync = useTriggerSourceSync();
  const checkHealth = useCheckSourceHealth();
  const resetCircuit = useResetSourceCircuit();

  const [disabling, setDisabling] = useState<AdminSource | null>(null);
  const [syncing, setSyncing] = useState<{ source: AdminSource; jobType: ManualSyncJobType } | null>(null);
  const [resetting, setResetting] = useState<AdminSource | null>(null);

  const handleToggle = (source: AdminSource, enabled: boolean) => {
    if (!enabled) {
      setDisabling(source);
      return;
    }
    updateSource.mutate({ code: source.code, enabled: true });
  };

  return (
    <AdminPageShell
      title="Source integrations"
      description="Health, circuit breakers, checkpoints and manual synchronization for every procurement source."
      actions={
        <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw className={isFetching ? "animate-spin" : undefined} /> Refresh
        </Button>
      }
    >
      <p className="text-[13px] text-muted-foreground">
        KIMDIS and Consultations discover new records. ESIDIS sources are <strong className="font-medium text-foreground">enrichment sources</strong> that add detail to existing opportunities by system number. The Technical Specifications repository is{" "}
        <strong className="font-medium text-foreground">lookup-only</strong> and reports <em>Degraded</em> by design, because its row data requires an interactive browser session.
      </p>

      {isPending ? (
        <CardGridSkeleton count={6} className="[&>*]:h-[420px]" />
      ) : isError ? (
        <QueryError message={error.message} onRetry={() => refetch()} />
      ) : sources.length === 0 ? (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState icon={Database} title="No sources registered" description="Sources are registered automatically when the API starts." />
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {sources.map((source) => (
            <SourceCard
              key={source.id}
              source={source}
              onToggleEnabled={handleToggle}
              onSync={(s, jobType) => setSyncing({ source: s, jobType })}
              onHealthCheck={(s) => checkHealth.mutate(s.code)}
              onResetCircuit={setResetting}
              isToggling={updateSource.isPending && updateSource.variables?.code === source.code}
              isCheckingHealth={checkHealth.isPending && checkHealth.variables === source.code}
            />
          ))}
        </div>
      )}

      <BackfillPanel />

      <ConfirmationDialog
        isOpen={!!disabling}
        onClose={() => setDisabling(null)}
        title={`Disable ${disabling?.name ?? "source"}?`}
        description="Scheduled and manual synchronizations will be skipped until the source is enabled again. Existing records are kept."
        confirmText="Disable source"
        variant="destructive"
        isLoading={updateSource.isPending}
        onConfirm={() => disabling && updateSource.mutate({ code: disabling.code, enabled: false }, { onSettled: () => setDisabling(null) })}
      />

      <ConfirmationDialog
        isOpen={!!syncing}
        onClose={() => setSyncing(null)}
        title={`Run ${syncing ? getSyncJobTypeLabel(syncing.jobType).toLowerCase() : ""} sync for ${syncing?.source.name ?? ""}?`}
        description={
          syncing?.jobType === SyncJobTypes.BACKFILL
            ? "A backfill re-walks the historical window. It can take a long time and sends many requests to the official source."
            : `Fetches records changed since the last checkpoint${syncing?.source.last_success_at ? ` (last success ${formatDateTime(syncing.source.last_success_at)})` : ""}. The job runs in the background.`
        }
        confirmText="Queue sync"
        isLoading={triggerSync.isPending}
        onConfirm={() => syncing && triggerSync.mutate({ code: syncing.source.code, job_type: syncing.jobType }, { onSettled: () => setSyncing(null) })}
      />

      <ConfirmationDialog
        isOpen={!!resetting}
        onClose={() => setResetting(null)}
        title={`Reset circuit breaker for ${resetting?.name ?? "source"}?`}
        description="Requests to the source will be allowed immediately. If the source is still failing, the breaker will open again after repeated errors."
        confirmText="Reset circuit"
        isLoading={resetCircuit.isPending}
        onConfirm={() => resetting && resetCircuit.mutate(resetting.code, { onSettled: () => setResetting(null) })}
      />
    </AdminPageShell>
  );
};

export default AdminSourcesPage;
