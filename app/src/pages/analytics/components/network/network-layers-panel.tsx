import type { FC, ReactNode } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { getNetworkSignalOption, NetworkMeasureOptions, NetworkNodeColorOptions, NetworkSignalOptions } from "@/config/constants/dropdowns/market/network-form.options";
import type { NetworkMeasure, NetworkNodeColor, NetworkSignalKey } from "@/features/analytics/interfaces/analytics.interfaces";
import { cn } from "@/lib/utils";

interface NetworkLayersPanelProps {
  signal: NetworkSignalKey;
  onSignalChange: (v: NetworkSignalKey) => void;
  measure: NetworkMeasure;
  onMeasureChange: (v: NetworkMeasure) => void;
  nodeColor: NetworkNodeColor;
  onNodeColorChange: (v: NetworkNodeColor) => void;
  showNodeColor: boolean;
  showCompetitors: boolean;
  onShowCompetitorsChange: (v: boolean) => void;
  showSelf: boolean;
  onShowSelfChange: (v: boolean) => void;
  labels: boolean;
  onLabelsChange: (v: boolean) => void;
}

const BAND_CLASSES = ["bg-success", "bg-warning", "bg-danger"];

const Group: FC<{ title: string; children: ReactNode }> = ({ title, children }) => (
  <fieldset className="flex flex-col gap-2 border-b border-border px-4 py-3 last:border-b-0">
    <legend className="contents">
      <span className="text-overline mb-1 block text-muted-foreground">{title}</span>
    </legend>
    {children}
  </fieldset>
);

const Segmented = <T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string }) => (
  <div className="inline-flex max-w-full gap-0.5 rounded-lg border border-border bg-surface-soft p-0.5" role="group" aria-label={label}>
    {options.map((o) => (
      <button
        key={o.id}
        type="button"
        aria-pressed={value === o.id}
        onClick={() => onChange(o.id)}
        className={cn("rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap text-muted-foreground transition-colors", value === o.id && "bg-card text-foreground shadow-sm ring-1 ring-border")}
      >
        {o.label}
      </button>
    ))}
  </div>
);

/** Display options applied to every network view: one line-colour signal, sizing, node colouring and highlights. */
export const NetworkLayersPanel: FC<NetworkLayersPanelProps> = (p) => {
  const active = getNetworkSignalOption(p.signal);
  return (
    <div className="max-h-[min(70dvh,640px)] overflow-y-auto" role="group" aria-labelledby="network-layers-title">
      <header className="flex items-baseline justify-between gap-2 px-4 pt-3.5">
        <h2 id="network-layers-title" className="text-card-title">
          Layers
        </h2>
        <span className="text-caption text-muted-foreground">Apply to every view</span>
      </header>
      <Group title="Colour lines by (pick one)">
        <RadioGroup value={p.signal} onValueChange={(v) => p.onSignalChange(v as NetworkSignalKey)} className="gap-1.5">
          {NetworkSignalOptions.map((o) => (
            <div key={o.id} className="flex items-center gap-2.5">
              <RadioGroupItem value={o.id} id={`network-signal-${o.id}`} />
              <Label htmlFor={`network-signal-${o.id}`} className="cursor-pointer text-[13px] font-normal text-foreground">
                {o.label}
              </Label>
            </div>
          ))}
        </RadioGroup>
        <div className="mt-1 flex flex-col gap-1.5 rounded-md bg-surface-soft px-2.5 py-2 text-xs text-muted-foreground">
          <span>{active.description}</span>
          {active.bands && (
            <span className="flex flex-wrap gap-x-2.5 gap-y-1">
              {active.bands.map((b, i) => (
                <span key={b} className="inline-flex items-center gap-1.5 text-body">
                  <span className={cn("size-2.5 rounded-[3px]", BAND_CLASSES[i])} aria-hidden />
                  {b}
                </span>
              ))}
            </span>
          )}
        </div>
      </Group>
      <Group title="Size by">
        <Segmented label="Size by" value={p.measure} options={NetworkMeasureOptions} onChange={p.onMeasureChange} />
      </Group>
      {p.showNodeColor && (
        <Group title="Node colour">
          <Segmented label="Node colour" value={p.nodeColor} options={NetworkNodeColorOptions} onChange={p.onNodeColorChange} />
        </Group>
      )}
      <Group title="Highlight">
        <div className="flex items-center gap-2.5">
          <Checkbox id="network-show-competitors" checked={p.showCompetitors} onCheckedChange={(v) => p.onShowCompetitorsChange(v === true)} />
          <Label htmlFor="network-show-competitors" className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-normal text-foreground">
            <span className="size-2.5 rounded-[3px] border-[2.5px] border-chart-3" aria-hidden />
            Competitors
          </Label>
        </div>
        <div className="flex items-center gap-2.5">
          <Checkbox id="network-show-self" checked={p.showSelf} onCheckedChange={(v) => p.onShowSelfChange(v === true)} />
          <Label htmlFor="network-show-self" className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-normal text-foreground">
            <span className="size-2.5 rounded-[3px] bg-chart-4" aria-hidden />
            Your company
          </Label>
        </div>
        <div className="flex items-center gap-2.5">
          <Checkbox id="network-show-labels" checked={p.labels} onCheckedChange={(v) => p.onLabelsChange(v === true)} />
          <Label htmlFor="network-show-labels" className="cursor-pointer text-[13px] font-normal text-foreground">
            Labels
          </Label>
        </div>
      </Group>
    </div>
  );
};
