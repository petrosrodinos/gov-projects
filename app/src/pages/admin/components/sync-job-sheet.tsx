import type { FC } from "react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { getSyncJobTypeLabel } from "@/config/constants/dropdowns/admin/sync-job-type-form.options";
import { getSyncTriggerLabel } from "@/config/constants/dropdowns/admin/sync-trigger.options";
import type { SyncJobWithSource } from "@/features/admin/interfaces/admin.interfaces";
import { formatDateTime } from "@/lib/format";
import { DetailRow, JsonBlock, Never, SyncStatusBadge } from "./admin-ui";
import { formatDurationMs, formatInt } from "@/pages/admin/utils/admin-format.utils";

const Block: FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="space-y-2">
    <h3 className="text-overline text-muted-foreground">{title}</h3>
    {children}
  </section>
);

/** Right-side detail panel for a synchronization job. */
export const SyncJobSheet: FC<{ job: SyncJobWithSource | null; onClose: () => void }> = ({ job, onClose }) => (
  <Sheet open={!!job} onOpenChange={(open) => !open && onClose()}>
    <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
      {job && (
        <div className="space-y-6">
          <SheetHeader>
            <SheetTitle className="flex flex-wrap items-center gap-2">
              {job.source.name} <SyncStatusBadge status={job.status} />
            </SheetTitle>
            <SheetDescription>
              {getSyncJobTypeLabel(job.job_type)} sync{job.dataset ? ` · ${job.dataset}` : ""} · <span className="font-mono text-[12px]">{job.id}</span>
            </SheetDescription>
          </SheetHeader>

          <Block title="Run">
            <dl className="divide-y divide-border">
              <DetailRow label="Source">
                <span className="font-mono text-[12px]">{job.source.code}</span>
              </DetailRow>
              <DetailRow label="Triggered by">
                {getSyncTriggerLabel(job.triggered_by)}
                {job.triggered_by && job.triggered_by !== "scheduler" && <span className="ml-1 font-mono text-[11px] text-muted-foreground">{job.triggered_by}</span>}
              </DetailRow>
              <DetailRow label="Queued" numeric>
                {formatDateTime(job.created_at)}
              </DetailRow>
              <DetailRow label="Started" numeric>
                {formatDateTime(job.started_at) ?? <Never label="Not started" />}
              </DetailRow>
              <DetailRow label="Finished" numeric>
                {formatDateTime(job.finished_at) ?? <Never label="Not finished" />}
              </DetailRow>
              <DetailRow label="Duration" numeric>
                {formatDurationMs(job.duration_ms) ?? <Never label="—" />}
              </DetailRow>
              {job.queue_job_id && (
                <DetailRow label="Queue job">
                  <span className="font-mono text-[12px]">{job.queue_job_id}</span>
                </DetailRow>
              )}
            </dl>
          </Block>

          <Block title="Records">
            <dl className="grid grid-cols-2 gap-x-6 sm:grid-cols-3">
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
          </Block>

          {job.error && (
            <Block title="Error">
              <pre className="max-h-72 overflow-auto rounded-md border border-danger/25 bg-danger-soft p-3 font-mono text-[12px] whitespace-pre-wrap break-words text-danger">{job.error}</pre>
            </Block>
          )}

          <Block title="Parameters">
            <JsonBlock value={job.params} emptyLabel="No parameters" />
          </Block>
          <Block title="Cursor before">
            <JsonBlock value={job.cursor_before} emptyLabel="No cursor" />
          </Block>
          <Block title="Cursor after">
            <JsonBlock value={job.cursor_after} emptyLabel="No cursor" />
          </Block>
        </div>
      )}
    </SheetContent>
  </Sheet>
);
