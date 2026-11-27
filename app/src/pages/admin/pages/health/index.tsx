import { useMemo, type FC } from "react";
import { Activity, Database, RefreshCw, Server, Zap } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { HealthCheckStatusFormOptions } from "@/config/constants/dropdowns/admin/health-check-status-form.options";
import { AdminQueryKeys, useGetAdminSources, useGetSystemHealth } from "@/features/admin/hooks/use-admin";
import { useGetHealth } from "@/features/health/hooks/use-health";
import { HealthCheckStatus, HealthServiceName, type HealthResponse } from "@/features/health/interfaces/health.interfaces";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { formatDateTime, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AdminPageShell } from "@/pages/admin/components/admin-page-shell";
import { DetailRow, QueryError } from "@/pages/admin/components/admin-ui";
import { SourceHealthList, SystemDetailsCard } from "@/pages/admin/components/system-health-panels";
import { formatUptime } from "@/pages/admin/utils/admin-format.utils";

const STATUS_DOT: Record<string, string> = {
  [HealthCheckStatus.OK]: "bg-health-online",
  [HealthCheckStatus.DOWN]: "bg-health-offline",
  [HealthCheckStatus.NOT_CONFIGURED]: "bg-status-unknown",
};

interface ServiceCardProps {
  title: string;
  description: string;
  icon: React.ElementType;
  query: { data?: HealthResponse; isPending: boolean; isError: boolean; error: Error | null };
}

/** Live status card for one infrastructure service (public /health endpoint). */
const ServiceCard: FC<ServiceCardProps> = ({ title, description, icon: Icon, query }) => {
  const { data, isPending, isError, error } = query;
  const status = isError ? HealthCheckStatus.DOWN : data?.status;
  return (
    <section className="min-w-0 rounded-lg border border-border bg-card p-5" aria-label={title}>
      <header className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <Icon className="size-4 text-muted-foreground" aria-hidden />
          <h2 className="text-card-title">{title}</h2>
        </div>
        {isPending ? (
          <Skeleton className="h-5 w-24" />
        ) : (
          <span className="inline-flex items-center gap-1.5 text-[13px] font-medium" role="status">
            <span className={cn("size-2 rounded-full", STATUS_DOT[status ?? ""] ?? "bg-status-unknown")} aria-hidden />
            {getDropdownOptionLabel(HealthCheckStatusFormOptions, status)}
          </span>
        )}
      </header>
      <p className="mt-1 text-caption text-muted-foreground">{description}</p>
      {isPending ? (
        <div className="mt-3 space-y-2">
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-full" />
        </div>
      ) : isError ? (
        <p className="mt-3 rounded-md bg-danger-soft px-3 py-2 text-[13px] text-danger">{error?.message ?? "Unable to reach the health endpoint."}</p>
      ) : data ? (
        <dl className="mt-3 divide-y divide-border">
          <DetailRow label="Last checked" numeric>
            <span title={formatDateTime(data.timestamp) ?? undefined}>{formatRelative(data.timestamp)}</span>
          </DetailRow>
          {data.service === HealthServiceName.API ? (
            <DetailRow label="Uptime" numeric>
              {formatUptime(Math.floor(data.uptime_ms / 1000))}
            </DetailRow>
          ) : (
            <DetailRow label="Response time" numeric>
              {data.ms !== undefined ? `${data.ms} ms` : "—"}
            </DetailRow>
          )}
          {"message" in data && data.message && (
            <DetailRow label="Message">
              <span className="font-normal text-muted-foreground">{data.message}</span>
            </DetailRow>
          )}
        </dl>
      ) : null}
    </section>
  );
};

const AdminHealthPage: FC = () => {
  const queryClient = useQueryClient();
  const apiHealth = useGetHealth(HealthServiceName.API);
  const postgresHealth = useGetHealth(HealthServiceName.POSTGRES);
  const redisHealth = useGetHealth(HealthServiceName.REDIS);
  const system = useGetSystemHealth();
  const sources = useGetAdminSources();

  const sourceSummaries = useMemo(() => sources.data?.map((s) => ({ code: s.code, name: s.name, health: s.health, last_success_at: s.last_success_at })), [sources.data]);
  const isFetching = apiHealth.isFetching || postgresHealth.isFetching || redisHealth.isFetching || system.isFetching || sources.isFetching;

  const refreshAll = () => {
    void queryClient.invalidateQueries({ queryKey: ["health"] });
    void queryClient.invalidateQueries({ queryKey: [AdminQueryKeys.systemHealth] });
    void queryClient.invalidateQueries({ queryKey: [AdminQueryKeys.sources] });
  };

  return (
    <AdminPageShell
      title="System health"
      description="Live status of the API, database, cache and procurement sources. Refreshes automatically every 30 seconds."
      actions={
        <Button variant="outline" size="sm" onClick={refreshAll} disabled={isFetching}>
          <RefreshCw className={isFetching ? "animate-spin" : undefined} /> Refresh
        </Button>
      }
    >
      <div className="grid gap-4 md:grid-cols-3">
        <ServiceCard title="API" description="Core application availability." icon={Activity} query={apiHealth} />
        <ServiceCard title="PostgreSQL" description="Database connectivity via Prisma." icon={Database} query={postgresHealth} />
        <ServiceCard title="Redis" description="Cache, locks and job queues." icon={Zap} query={redisHealth} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        {sources.isError ? <QueryError message={sources.error.message} onRetry={() => sources.refetch()} /> : <SourceHealthList sources={sourceSummaries} loading={sources.isPending} />}
        {system.isError ? (
          <div className="space-y-2">
            <h2 className="flex items-center gap-2 text-card-title">
              <Server className="size-4 text-muted-foreground" aria-hidden /> System
            </h2>
            <QueryError message={system.error.message} onRetry={() => system.refetch()} />
          </div>
        ) : (
          <SystemDetailsCard system={system.data} loading={system.isPending} />
        )}
      </div>
    </AdminPageShell>
  );
};

export default AdminHealthPage;
