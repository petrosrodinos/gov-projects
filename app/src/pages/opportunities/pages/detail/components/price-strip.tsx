import type { FC } from "react";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

interface PriceStripProps {
  values: number[];
  budget: number | null;
  low: number | null;
  high: number | null;
  recommended: number | null;
  override: number | null;
}

/** Strip chart: comparable values as dots, recommended range shaded teal, recommended bid as teal marker (DESIGN.MD pricing workspace). */
export const PriceStrip: FC<PriceStripProps> = ({ values, budget, low, high, recommended, override }) => {
  const all = [...values, budget, low, high, recommended, override].filter((v): v is number => typeof v === "number" && v > 0);
  if (all.length < 2) return null;
  const rawMin = Math.min(...all);
  const rawMax = Math.max(...all);
  const pad = (rawMax - rawMin) * 0.05 || rawMax * 0.05 || 1;
  const min = Math.max(0, rawMin - pad);
  const max = rawMax + pad;
  const pos = (v: number) => `${((v - min) / (max - min)) * 100}%`;
  const label = `${values.length} comparable values from ${formatMoney(rawMin, true)} to ${formatMoney(rawMax, true)}${recommended ? `; recommended bid ${formatMoney(recommended)}` : ""}${low && high ? ` within ${formatMoney(low)}–${formatMoney(high)}` : ""}${budget ? `; budget ${formatMoney(budget)}` : ""}${override ? `; your price ${formatMoney(override)}` : ""}.`;

  const Marker: FC<{ value: number; className: string; text: string; top?: boolean }> = ({ value, className, text, top }) => (
    <div className="absolute inset-y-0 -translate-x-1/2" style={{ left: pos(value) }}>
      <div className={cn("absolute inset-y-1 left-1/2 w-0.5 -translate-x-1/2 rounded-full", className)} />
      <span className={cn("absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-xs bg-card px-1 text-[10px] font-medium", top ? "-top-5" : "-bottom-5")}>{text}</span>
    </div>
  );

  return (
    <figure className="space-y-2" aria-label="Comparable prices strip chart">
      <div className="relative mx-2 mb-6 mt-6 h-14 rounded-md bg-surface-soft" role="img" aria-label={label}>
        {low !== null && high !== null && <div className="absolute inset-y-0 rounded-sm border-x border-ai bg-ai/15" style={{ left: pos(low), width: `calc(${pos(high)} - ${pos(low)})` }} aria-hidden />}
        {values.map((v, i) => (
          <span key={i} className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-chart-1/60 ring-1 ring-card" style={{ left: pos(v), top: `${30 + (i % 3) * 20}%` }} aria-hidden />
        ))}
        {budget !== null && budget > 0 && <Marker value={budget} className="bg-primary" text="Budget" />}
        {recommended !== null && <Marker value={recommended} className="w-1 bg-ai" text="AI" top />}
        {override !== null && <Marker value={override} className="bg-warning" text="Yours" top={recommended === null} />}
      </div>
      <figcaption className="flex flex-wrap items-center justify-between gap-2 text-caption text-muted-foreground">
        <span className="tabular-nums">{formatMoney(min, true)}</span>
        <span className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full bg-chart-1/60" aria-hidden /> Comparable
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-3 rounded-xs border border-ai bg-ai/15" aria-hidden /> Recommended range
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-1 rounded-full bg-ai" aria-hidden /> AI recommendation
          </span>
          {budget !== null && (
            <span className="inline-flex items-center gap-1">
              <span className="h-3 w-0.5 bg-primary" aria-hidden /> Budget
            </span>
          )}
          {override !== null && (
            <span className="inline-flex items-center gap-1">
              <span className="h-3 w-0.5 bg-warning" aria-hidden /> Your price
            </span>
          )}
        </span>
        <span className="tabular-nums">{formatMoney(max, true)}</span>
      </figcaption>
    </figure>
  );
};
