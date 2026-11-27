import { useState, type FC, type ReactNode } from "react";
import { ChevronDown, Info, Play, RotateCcw, ShieldAlert, Stethoscope, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { HealthDot } from "@/components/ui/health-dot";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { getIntegrationMethodLabel } from "@/config/constants/dropdowns/admin/integration-method-form.options";
import { getSourceRoleDescription } from "@/config/constants/dropdowns/admin/source-role-description.options";
import { getSourceRoleLabel } from "@/config/constants/dropdowns/admin/source-role-form.options";
import { getSyncJobTypeLabel, ManualSyncJobTypeOptions } from "@/config/constants/dropdowns/admin/sync-job-type-form.options";
import { SourceRoles, SyncStatuses, type AdminSource, type ManualSyncJobType } from "@/features/admin/interfaces/admin.interfaces";
import { formatDateTime, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { DetailRow, JsonBlock, Never, SyncStatusBadge } from "./admin-ui";
import { formatDurationMs, formatInt } from "@/pages/admin/utils/admin-format.utils";

interface SourceCardProps {
  source: AdminSource;
  onToggleEnabled: (source: AdminSource, enabled: boolean) => void;
  onSync: (source: AdminSource, jobType: ManualSyncJobType) => void;
  onHealthCheck: (source: AdminSource) => void;
  onResetCircuit: (source: AdminSource) => void;
  isToggling?: boolean;
  isCheckingHealth?: boolean;
}

const Timestamp: FC<{ value: string | null; never?: string }> = ({ value, never }) =>
  value ? (
    <span className="tabular-nums" title={formatDateTime(value) ?? undefined}>
      {formatRelative(value)}
    </span>
  ) : (
    <Never label={never} />
  );

const Stat: FC<{ label: string; children: ReactNode; className?: string }> = ({ label, children, className }) => (
  <div className={cn("min-w-0 rounded-md bg-surface-soft px-3 py-2", className)}>
    <div className="text-overline text-muted-foreground">{label}</div>
    <div className="mt-0.5 truncate text-[13px] font-medium text-foreground tabular-nums">{children}</div>
  </div>
);

const Disclosure: FC<{ title: string; count?: number; children: ReactNode }> = ({ title, count, children }) => {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="border-t border-border">
      <CollapsibleTrigger className="flex w-full items-center justify-between gap-2 px-5 py-3 text-left text-[13px] font-medium text-foreground hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        <span>
          {title}
          {count !== undefined && <span className="ml-1.5 text-muted-foreground tabular-nums">({count})</span>}
        </span>
        <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />
      </CollapsibleTrigger>
      <CollapsibleContent className="px-5 pb-4">{children}</CollapsibleContent>
    </Collapsible>
  );
};

/** One procurement source integration: health, circuit breaker, sync controls, checkpoints and discovery notes. */
export const SourceCard: FC<SourceCardProps> = ({ source, onToggleEnabled, onSync, onHealthCheck, onResetCircuit, isToggling, isCheckingHealth }) => {
  const role = source.config?.role;
  const schedule = source.config?.schedule ?? null;
  const job = source.last_job;
  const jobInFlight = job?.status === SyncStatuses.RUNNING || job?.status === SyncStatuses.QUEUED;
  const isLookup = role === SourceRoles.LOOKUP;
  const syncDisabledReason = !source.enabled ? "Enable the source to synchronize it." : jobInFlight ? "A synchronization is already queued or running." : isLookup ? "Lookup-only source — it is not synchronized." : null;
  const circuitUntil = source.circuit.until ? new Date(source.circuit.until).toISOString() : source.circuit_open_until;
  const switchId = `source-enabled-${source.code}`;

  return (
    <article className={cn("flex flex-col rounded-lg border border-border bg-card", !source.enabled && "opacity-80")} aria-labelledby={`source-${source.code}-title`}>
      <header className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
        <div className="min-w-0 space-y-1">
          <h2 id={`source-${source.code}-title`} className="text-card-title text-foreground">
            {source.name}
          </h2>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-muted-foreground">
            <span className="rounded-xs bg-surface-soft px-1.5 py-0.5 font-mono text-[11px] text-foreground">{source.code}</span>
            <span>{getIntegrationMethodLabel(source.integration_method)}</span>
            {role && (
              <>
                <span aria-hidden>·</span>
                <span>{getSourceRoleLabel(role)}</span>
              </>
            )}
          </div>
        </div>
        <div className="flex items-center gap-4">
          <HealthDot health={source.health} />
          <div className="flex items-center gap-2">
            <Switch id={switchId} checked={source.enabled} disabled={isToggling} onCheckedChange={(checked) => onToggleEnabled(source, checked)} />
            <label htmlFor={switchId} className="text-[13px] text-muted-foreground">
              {source.enabled ? "Enabled" : "Disabled"}
            </label>
          </div>
        </div>
      </header>

      <div className="space-y-4 px-5 py-4">
        {source.description && <p className="text-[13px] text-muted-foreground">{source.description}</p>}

        {(role === SourceRoles.ENRICHMENT || role === SourceRoles.LOOKUP) && (
          <div className="flex gap-2 rounded-md border border-info/25 bg-info-soft px-3 py-2 text-[13px] text-info">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p>{getSourceRoleDescription(role)}</p>
          </div>
        )}

        {source.circuit.open && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-danger/25 bg-danger-soft px-3 py-2 text-[13px] text-danger" role="status">
            <span className="inline-flex items-center gap-2">
              <ShieldAlert className="size-4 shrink-0" aria-hidden />
              Circuit breaker open until {formatDateTime(circuitUntil) ?? "—"} · {source.circuit.failures} consecutive failures
            </span>
            <Button size="sm" variant="outline" onClick={() => onResetCircuit(source)}>
              <RotateCcw /> Reset circuit
            </Button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <Stat label="Last success">
            <Timestamp value={source.last_success_at} />
          </Stat>
          <Stat label="Last failure">
            <Timestamp value={source.last_failure_at} />
          </Stat>
          <Stat label="Records">{formatInt(source.records_retrieved)}</Stat>
          <Stat label="Avg response">{source.avg_response_ms !== null ? `${formatInt(source.avg_response_ms)} ms` : <Never label="Not measured" />}</Stat>
          <Stat label="Error rate">
            <span className={cn(source.error_rate > 0.5 ? "text-danger" : source.error_rate > 0.1 ? "text-warning" : undefined)}>{(source.error_rate * 100).toFixed(0)}%</span>
          </Stat>
          <Stat label="Circuit">
            {source.circuit.open ? (
              <span className="text-danger">Open</span>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                Closed
                {source.circuit.failures > 0 && <span className="text-warning">· {source.circuit.failures} fail.</span>}
              </span>
            )}
          </Stat>
          <Stat label="Health check">
            <Timestamp value={source.last_health_check_at} />
          </Stat>
          <Stat label="Schedule">{schedule ? <span className="font-mono text-[12px]">{schedule}</span> : <Never label="Not scheduled" />}</Stat>
        </div>

        {source.last_error && (
          <div className="rounded-md border border-border bg-surface-soft px-3 py-2">
            <div className="text-overline text-muted-foreground">Last error</div>
            <p className="mt-0.5 line-clamp-3 text-[13px] break-words text-foreground" title={source.last_error}>
              {source.last_error}
            </p>
          </div>
        )}

        <div className="rounded-md border border-border px-3 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-overline text-muted-foreground">Last job</span>
            {job ? (
              <span className="flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
                <SyncStatusBadge status={job.status} />
                <span>{getSyncJobTypeLabel(job.job_type)}</span>
                <span aria-hidden>·</span>
                <Timestamp value={job.started_at ?? job.created_at} />
                {job.duration_ms !== null && (
                  <>
                    <span aria-hidden>·</span>
                    <span className="tabular-nums">{formatDurationMs(job.duration_ms)}</span>
                  </>
                )}
              </span>
            ) : (
              <Never label="No jobs yet" />
            )}
          </div>
          {job && (
            <dl className="mt-2 grid grid-cols-2 gap-x-4 sm:grid-cols-5">
              <DetailRow label="Fetched" numeric>
                {formatInt(job.records_fetched)}
              </DetailRow>
              <DetailRow label="Created" numeric>
                {formatInt(job.records_created)}
              </DetailRow>
              <DetailRow label="Updated" numeric>
                {formatInt(job.records_updated)}
              </DetailRow>
              <DetailRow label="Skipped" numeric>
                {formatInt(job.records_skipped)}
              </DetailRow>
              <DetailRow label="Failed" numeric>
                <span className={job.records_failed > 0 ? "text-danger" : undefined}>{formatInt(job.records_failed)}</span>
              </DetailRow>
            </dl>
          )}
          {job?.error && <p className="mt-1 line-clamp-2 text-caption break-words text-danger">{job.error}</p>}
        </div>
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border px-5 py-3">
        <TooltipProvider delayDuration={200}>
          <Tooltip>
            <TooltipTrigger asChild>
              <span tabIndex={syncDisabledReason ? 0 : -1}>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="sm" disabled={!!syncDisabledReason}>
                      <Play /> Sync now <ChevronDown />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-72">
                    <DropdownMenuLabel>Synchronization type</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {ManualSyncJobTypeOptions.map((o) => (
                      <DropdownMenuItem key={o.id} onSelect={() => onSync(source, o.id)} className="flex-col items-start gap-0.5">
                        <span className="font-medium">{o.label}</span>
                        <span className="text-caption text-muted-foreground">{o.description}</span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </span>
            </TooltipTrigger>
            {syncDisabledReason && <TooltipContent>{syncDisabledReason}</TooltipContent>}
          </Tooltip>
        </TooltipProvider>
        <Button size="sm" variant="outline" onClick={() => onHealthCheck(source)} loading={isCheckingHealth} disabled={isCheckingHealth}>
          <Stethoscope /> Health check
        </Button>
        {!source.circuit.open && source.circuit.failures > 0 && (
          <Button size="sm" variant="ghost" onClick={() => onResetCircuit(source)}>
            <Zap /> Reset circuit
          </Button>
        )}
      </div>

      <Disclosure title="Checkpoints" count={source.checkpoints.length}>
        {source.checkpoints.length === 0 ? (
          <p className="text-caption italic text-muted-foreground">No checkpoints recorded yet.</p>
        ) : (
          <div className="rounded-md border border-border">
            <Table>
              <TableHeader className="bg-surface-soft">
                <TableRow>
                  <TableHead>Dataset</TableHead>
                  <TableHead>Last successful sync</TableHead>
                  <TableHead>Last source date</TableHead>
                  <TableHead className="text-right">Page</TableHead>
                  <TableHead className="min-w-[220px]">Cursor</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {source.checkpoints.map((c) => (
                  <TableRow key={c.id} className="align-top">
                    <TableCell className="font-mono text-[12px]">{c.dataset}</TableCell>
                    <TableCell className="text-[13px] tabular-nums whitespace-nowrap">{formatDateTime(c.last_successful_sync) ?? <Never />}</TableCell>
                    <TableCell className="text-[13px] tabular-nums whitespace-nowrap">{formatDateTime(c.last_source_date) ?? <Never label="Unknown" />}</TableCell>
                    <TableCell className="text-right text-[13px] tabular-nums">{c.last_page ?? "—"}</TableCell>
                    <TableCell>
                      <JsonBlock value={c.source_cursor} emptyLabel="No cursor" className="max-h-40" />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Disclosure>

      <Disclosure title="Integration notes">
        {source.discovery ? (
          <div className="space-y-4 text-[13px]">
            <dl className="divide-y divide-border">
              <DetailRow label="Base URL">
                <span className="font-mono text-[12px] break-all">{source.discovery.baseUrl || source.base_url}</span>
              </DetailRow>
              <DetailRow label="System">{source.system.name}</DetailRow>
              {source.discovery.datasets.length > 0 && <DetailRow label="Datasets">{source.discovery.datasets.join(", ")}</DetailRow>}
              <DetailRow label="Pagination">{source.discovery.pagination}</DetailRow>
              <DetailRow label="Rate limit">{source.discovery.rateLimit}</DetailRow>
            </dl>
            {source.discovery.endpoints.length > 0 && (
              <div>
                <h3 className="mb-1.5 text-overline text-muted-foreground">Endpoints</h3>
                <ul className="space-y-1.5">
                  {source.discovery.endpoints.map((e) => (
                    <li key={`${e.method}-${e.path}`} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="rounded-xs bg-surface-soft px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground">{e.method}</span>
                      <code className="font-mono text-[12px] break-all text-foreground">{e.path}</code>
                      <span className="text-muted-foreground">— {e.description}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {source.discovery.notes.length > 0 && (
              <div>
                <h3 className="mb-1.5 text-overline text-muted-foreground">Notes</h3>
                <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                  {source.discovery.notes.map((n, i) => (
                    <li key={i}>{n}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <p className="text-caption italic text-muted-foreground">No discovery documentation for this source.</p>
        )}
      </Disclosure>
    </article>
  );
};
