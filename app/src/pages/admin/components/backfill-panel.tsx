import { useMemo, useState, type FC } from "react";
import { differenceInCalendarDays, format, parse, subMonths } from "date-fns";
import { History, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import { DateRangePicker, type DateRangeValue } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import { SectionCard } from "@/components/ui/section-card";
import { useGetSyncJobs, useTriggerSourceBackfill } from "@/features/admin/hooks/use-admin";
import { BackfillDatasets, SyncJobTypes, type BackfillDataset, type BackfillParams, type SyncJobWithSource } from "@/features/admin/interfaces/admin.interfaces";
import { formatDateTime, formatDurationMs, formatNumber } from "@/lib/format";
import { SyncStatusBadge } from "@/pages/admin/components/admin-ui";

const SOURCE_CODE = "KIMDIS";
const ISO = "yyyy-MM-dd";
const MAX_DAYS = 731;
/** Rough KIMDIS volume: ~1,000 records per dataset per day at 50 per page. */
const PAGES_PER_DATASET_DAY = 20;

const DATASET_OPTIONS: { id: BackfillDataset; label: string; hint: string }[] = [
  { id: BackfillDatasets.NOTICE, label: "Notices", hint: "Tenders (PROC)" },
  { id: BackfillDatasets.REQUEST, label: "Requests", hint: "Approved requests (REQ)" },
  { id: BackfillDatasets.AUCTION, label: "Awards", hint: "Award decisions (AWRD)" },
  { id: BackfillDatasets.CONTRACT, label: "Contracts", hint: "Signed contracts (SYMV)" },
  { id: BackfillDatasets.PAYMENT, label: "Payments", hint: "Payment orders (PAY)" },
];

const PRESETS = [
  { label: "Last month", months: 1 },
  { label: "3 months", months: 3 },
  { label: "6 months", months: 6 },
  { label: "12 months", months: 12 },
];

const today = () => format(new Date(), ISO);
const monthsAgo = (months: number) => format(subMonths(new Date(), months), ISO);
const dayCount = (from: string, to: string) => differenceInCalendarDays(parse(to, ISO, new Date()), parse(from, ISO, new Date())) + 1;

const jobWindow = (job: SyncJobWithSource) => {
  const params = job.params as BackfillParams | null;
  return params?.backfill ? { from: params.backfill.dateFrom, to: params.backfill.dateTo, datasets: params.datasets ?? null } : null;
};

/** Admin control to run a date-windowed historical backfill of KIMDIS datasets, plus the most recent backfill jobs. */
export const BackfillPanel: FC = () => {
  const [range, setRange] = useState<DateRangeValue>({ from: monthsAgo(6), to: today() });
  const [datasets, setDatasets] = useState<BackfillDataset[]>([BackfillDatasets.AUCTION, BackfillDatasets.CONTRACT]);
  const [confirming, setConfirming] = useState(false);

  const backfill = useTriggerSourceBackfill();
  const jobs = useGetSyncJobs({ source: SOURCE_CODE, limit: 30 });
  const recent = useMemo(() => (jobs.data?.data ?? []).filter((j) => j.job_type === SyncJobTypes.BACKFILL).slice(0, 5), [jobs.data]);
  const running = (jobs.data?.data ?? []).some((j) => j.status === "QUEUED" || j.status === "RUNNING");

  const to = range.to ?? range.from;
  const days = range.from && to ? dayCount(range.from, to) : 0;
  const rangeError = !range.from ? "Pick a date range." : days < 1 ? "The start date must be on or before the end date." : days > MAX_DAYS ? `The window cannot exceed ${MAX_DAYS} days.` : to! > today() ? "The end date cannot be in the future." : null;
  const estimate = days * datasets.length * PAGES_PER_DATASET_DAY;
  const canRun = !rangeError && datasets.length > 0 && !running;

  const toggle = (id: BackfillDataset, checked: boolean) => setDatasets((prev) => (checked ? [...prev, id] : prev.filter((d) => d !== id)));

  return (
    <SectionCard
      title="Historical backfill"
      description="Re-import KIMDIS records for a date window without touching the incremental checkpoints. Runs as a background job."
      actions={
        <Button size="sm" disabled={!canRun} onClick={() => setConfirming(true)}>
          <Play /> Run backfill
        </Button>
      }
    >
      <div className="space-y-5">
        <div className="grid gap-4 md:grid-cols-[minmax(0,320px)_1fr]">
          <div className="space-y-2">
            <Label className="text-[12px] font-medium text-muted-foreground">Date range (submission date)</Label>
            <DateRangePicker label="Backfill date range" value={range} onChange={setRange} clearable={false} />
            <div className="flex flex-wrap gap-1" role="group" aria-label="Range presets">
              {PRESETS.map((p) => (
                <Button key={p.label} type="button" size="sm" variant={range.from === monthsAgo(p.months) && range.to === today() ? "secondary" : "ghost"} onClick={() => setRange({ from: monthsAgo(p.months), to: today() })}>
                  {p.label}
                </Button>
              ))}
            </div>
            {rangeError && <p className="text-[12px] text-destructive">{rangeError}</p>}
          </div>

          <fieldset className="space-y-2">
            <legend className="text-[12px] font-medium text-muted-foreground">Datasets</legend>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {DATASET_OPTIONS.map((o) => (
                <label key={o.id} className="flex cursor-pointer items-start gap-2 rounded-md border border-border px-3 py-2">
                  <Checkbox checked={datasets.includes(o.id)} onCheckedChange={(v) => toggle(o.id, v === true)} className="mt-0.5" />
                  <span className="min-w-0">
                    <span className="block text-[13px] font-medium">{o.label}</span>
                    <span className="block text-[12px] text-muted-foreground">{o.hint}</span>
                  </span>
                </label>
              ))}
            </div>
            {datasets.length === 0 && <p className="text-[12px] text-destructive">Select at least one dataset.</p>}
          </fieldset>
        </div>

        <p className="text-[13px] text-muted-foreground">
          {rangeError ? null : (
            <>
              {formatNumber(days)} days × {datasets.length} dataset{datasets.length === 1 ? "" : "s"} ≈ <span className="tabular-nums text-foreground">{formatNumber(estimate)}</span> requests to the official source (rate-limited, so this can take a long time). Records already imported are updated, not duplicated.
            </>
          )}
          {running && <span className="ml-1 text-warning">A synchronization is already queued or running — wait for it to finish.</span>}
        </p>

        <div className="space-y-2">
          <h3 className="inline-flex items-center gap-2 text-[13px] font-medium">
            <History className="size-4 text-muted-foreground" aria-hidden /> Recent backfills
          </h3>
          {recent.length === 0 ? (
            <p className="text-[13px] text-muted-foreground">No backfills have been run yet.</p>
          ) : (
            <ul className="divide-y divide-border rounded-md border border-border">
              {recent.map((job) => {
                const w = jobWindow(job);
                return (
                  <li key={job.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[13px]">
                    <div className="min-w-0">
                      <p className="font-medium tabular-nums">{w ? `${w.from} → ${w.to}` : "Legacy backfill"}</p>
                      <p className="text-[12px] text-muted-foreground">
                        {w?.datasets?.join(", ") ?? "all datasets"} · {formatDateTime(job.created_at)}
                        {job.duration_ms ? ` · ${formatDurationMs(job.duration_ms)}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-[12px] tabular-nums text-muted-foreground">
                        {formatNumber(job.records_created)} new · {formatNumber(job.records_updated)} updated · {formatNumber(job.records_failed)} failed
                      </span>
                      <SyncStatusBadge status={job.status} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <ConfirmationDialog
        isOpen={confirming}
        onClose={() => setConfirming(false)}
        title={`Backfill ${range.from} → ${to}?`}
        description={`Fetches ${datasets.map((d) => d).join(", ")} from the official source for ${formatNumber(days)} days (about ${formatNumber(estimate)} requests). The scheduled sync for KIMDIS pauses while it runs.`}
        confirmText="Queue backfill"
        isLoading={backfill.isPending}
        onConfirm={() => range.from && backfill.mutate({ code: SOURCE_CODE, date_from: range.from, date_to: to, datasets }, { onSettled: () => setConfirming(false) })}
      />
    </SectionCard>
  );
};
