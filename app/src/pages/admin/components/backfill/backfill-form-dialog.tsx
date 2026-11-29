import { useEffect, useState, type FC } from "react";
import { differenceInCalendarDays, format, parse, subMonths } from "date-fns";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DateRangePicker, type DateRangeValue } from "@/components/ui/date-picker";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useCreateBackfill, useUpdateBackfill } from "@/features/admin/hooks/use-backfills";
import { BackfillDatasets, type BackfillConfigDto, type BackfillDataset, type BackfillRunDetail } from "@/features/admin/interfaces/backfill.interfaces";
import { formatNumber } from "@/lib/format";
import { DATASET_LABELS } from "./backfill-ui";

const ISO = "yyyy-MM-dd";
const DATASET_ORDER: BackfillDataset[] = [BackfillDatasets.NOTICE, BackfillDatasets.REQUEST, BackfillDatasets.AUCTION, BackfillDatasets.CONTRACT, BackfillDatasets.PAYMENT];
const PAGES_PER_DATASET_DAY = 20;
const MAX_DAYS = 3660;
const DEFAULT_PLATFORM_LIMIT = 40;

const today = () => format(new Date(), ISO);
const monthsAgo = (m: number) => format(subMonths(new Date(), m), ISO);
const PRESETS = [
  { label: "6 months", from: () => monthsAgo(6) },
  { label: "12 months", from: () => monthsAgo(12) },
  { label: "2 years", from: () => monthsAgo(24) },
  { label: "Since 2020", from: () => "2020-01-01" },
];

const OrderOptions = [
  { id: "newest", label: "Newest first (recent data appears first)" },
  { id: "oldest", label: "Oldest first" },
];

interface Props {
  open: boolean;
  onClose: () => void;
  /** When set, edits this run (only PENDING / PAUSED runs can be edited). */
  run?: BackfillRunDetail | null;
  platformLimit?: number;
  onCreated?: (id: string) => void;
}

const toInt = (v: string, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : fallback;
};

/** Create or edit the configuration of a historical backfill (date window, datasets, pacing, retries). */
export const BackfillFormDialog: FC<Props> = ({ open, onClose, run, platformLimit = DEFAULT_PLATFORM_LIMIT, onCreated }) => {
  const create = useCreateBackfill();
  const update = useUpdateBackfill();
  const editing = !!run;

  const [name, setName] = useState("");
  const [range, setRange] = useState<DateRangeValue>({ from: monthsAgo(12), to: today() });
  const [datasets, setDatasets] = useState<BackfillDataset[]>([BackfillDatasets.NOTICE, BackfillDatasets.AUCTION, BackfillDatasets.CONTRACT]);
  const [order, setOrder] = useState("newest");
  const [rpm, setRpm] = useState(String(platformLimit));
  const [slice, setSlice] = useState("100");
  const [attempts, setAttempts] = useState("3");
  const [relink, setRelink] = useState(true);

  useEffect(() => {
    if (!open) return;
    if (run) {
      setName(run.name ?? "");
      setRange({ from: run.date_from.slice(0, 10), to: run.date_to.slice(0, 10) });
      setDatasets(run.datasets as BackfillDataset[]);
      setOrder(run.newest_first ? "newest" : "oldest");
      setRpm(String(run.requests_per_minute));
      setSlice(String(run.slice_pages));
      setAttempts(String(run.max_day_attempts));
      setRelink(run.relink_when_done);
    } else {
      setName("");
      setRange({ from: monthsAgo(12), to: today() });
      setDatasets([BackfillDatasets.NOTICE, BackfillDatasets.AUCTION, BackfillDatasets.CONTRACT]);
      setOrder("newest");
      setRpm(String(platformLimit));
      setSlice("100");
      setAttempts("3");
      setRelink(true);
    }
  }, [open, run, platformLimit]);

  const to = range.to ?? range.from;
  const days = range.from && to ? differenceInCalendarDays(parse(to, ISO, new Date()), parse(range.from, ISO, new Date())) + 1 : 0;
  const error = !range.from ? "Pick a date range." : days < 1 ? "The start date must be on or before the end date." : days > MAX_DAYS ? `The window cannot exceed ${MAX_DAYS} days.` : to! > today() ? "The end date cannot be in the future." : datasets.length === 0 ? "Select at least one dataset." : null;
  const requests = days * datasets.length * PAGES_PER_DATASET_DAY;
  const effectiveRpm = Math.min(toInt(rpm, platformLimit), platformLimit);
  const etaHours = effectiveRpm > 0 ? requests / effectiveRpm / 60 : 0;
  const busy = create.isPending || update.isPending;

  const toggle = (id: BackfillDataset, checked: boolean) => setDatasets((prev) => DATASET_ORDER.filter((d) => (d === id ? checked : prev.includes(d))));

  const submit = () => {
    if (error || !range.from) return;
    const dto: BackfillConfigDto = {
      name: name.trim() || null,
      date_from: range.from,
      date_to: to!,
      datasets,
      newest_first: order === "newest",
      requests_per_minute: toInt(rpm, platformLimit),
      slice_pages: toInt(slice, 100),
      max_day_attempts: toInt(attempts, 3),
      relink_when_done: relink,
    };
    if (run) update.mutate({ id: run.id, data: dto }, { onSuccess: onClose });
    else create.mutate(dto, { onSuccess: (created) => { onClose(); onCreated?.(created.id); } });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit backfill" : "New backfill"}</DialogTitle>
          <DialogDescription>
            {editing ? "Changes apply the next time the run is resumed. Days already imported are kept and skipped." : "Saved as a draft: nothing is fetched until you press Start. It runs in the background on the API."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="space-y-1.5">
            <Label htmlFor="bf-name" className="text-[12px] font-medium text-muted-foreground">
              Name (optional)
            </Label>
            <Input id="bf-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="e.g. Awards & contracts 2024–2026" />
          </div>

          <div className="space-y-2">
            <Label className="text-[12px] font-medium text-muted-foreground">Date range (KIMDIS submission date)</Label>
            <DateRangePicker label="Backfill date range" value={range} onChange={setRange} clearable={false} />
            <div className="flex flex-wrap gap-1" role="group" aria-label="Range presets">
              {PRESETS.map((p) => (
                <Button key={p.label} type="button" size="sm" variant={range.from === p.from() && range.to === today() ? "secondary" : "ghost"} onClick={() => setRange({ from: p.from(), to: today() })}>
                  {p.label}
                </Button>
              ))}
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-[12px] font-medium text-muted-foreground">Datasets</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {DATASET_ORDER.map((id) => (
                <label key={id} className="flex cursor-pointer items-start gap-2 rounded-md border border-border px-3 py-2">
                  <Checkbox checked={datasets.includes(id)} onCheckedChange={(v) => toggle(id, v === true)} className="mt-0.5" />
                  <span className="min-w-0">
                    <span className="block text-[13px] font-medium">{DATASET_LABELS[id].label}</span>
                    <span className="block text-[12px] text-muted-foreground">{DATASET_LABELS[id].hint}</span>
                  </span>
                </label>
              ))}
            </div>
            <p className="text-[12px] text-muted-foreground">Datasets run in this order, so tenders are in place before awards and contracts are linked to them.</p>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-[12px] font-medium text-muted-foreground">Order</Label>
              <Select value={order} onValueChange={setOrder}>
                <SelectTrigger aria-label="Day order" className="h-9 bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OrderOptions.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bf-rpm" className="text-[12px] font-medium text-muted-foreground">
                Requests per minute
              </Label>
              <Input id="bf-rpm" type="number" min={1} max={330} value={rpm} onChange={(e) => setRpm(e.target.value)} />
              <p className="text-[12px] text-muted-foreground">
                The API caps all KIMDIS traffic at <span className="tabular-nums">{platformLimit}</span>/min; the effective rate is the lower of the two.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bf-slice" className="text-[12px] font-medium text-muted-foreground">
                Requests per slice
              </Label>
              <Input id="bf-slice" type="number" min={20} max={500} value={slice} onChange={(e) => setSlice(e.target.value)} />
              <p className="text-[12px] text-muted-foreground">How much work before the run yields to other syncs and re-checks pause/cancel.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bf-attempts" className="text-[12px] font-medium text-muted-foreground">
                Attempts per failed day
              </Label>
              <Input id="bf-attempts" type="number" min={1} max={10} value={attempts} onChange={(e) => setAttempts(e.target.value)} />
            </div>
          </div>

          <label className="flex cursor-pointer items-start justify-between gap-4 rounded-md border border-border px-3 py-2">
            <span className="min-w-0">
              <span className="block text-[13px] font-medium">Link awards and contracts to tenders when finished</span>
              <span className="block text-[12px] text-muted-foreground">Matches stored records by reference and advances the tender status. Required for the award rate to be meaningful.</span>
            </span>
            <Switch checked={relink} onCheckedChange={setRelink} aria-label="Link when finished" />
          </label>

          {error ? (
            <p className="text-[13px] text-destructive">{error}</p>
          ) : (
            <p className="text-[13px] text-muted-foreground">
              {formatNumber(days)} days × {datasets.length} dataset{datasets.length === 1 ? "" : "s"} ≈ <span className="tabular-nums text-foreground">{formatNumber(requests)}</span> requests, roughly{" "}
              <span className="tabular-nums text-foreground">{etaHours < 1 ? "under an hour" : etaHours < 48 ? `${Math.round(etaHours)} hours` : `${Math.round(etaHours / 24)} days`}</span> at {effectiveRpm}/min. Estimates assume about {PAGES_PER_DATASET_DAY} pages per dataset per day.
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={!!error || busy}>
            {editing ? "Save changes" : "Create backfill"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
