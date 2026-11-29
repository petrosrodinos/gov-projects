import type { FC } from "react";
import { getNetworkSignalOption } from "@/config/constants/dropdowns/market/network-form.options";
import { NetworkMeasures, NetworkNodeColors, NetworkViews, type NetworkMeasure, type NetworkNodeColor, type NetworkSignalKey, type NetworkView } from "@/features/analytics/interfaces/analytics.interfaces";
import { cn } from "@/lib/utils";

interface NetworkLegendProps {
  view: NetworkView;
  signal: NetworkSignalKey;
  measure: NetworkMeasure;
  nodeColor: NetworkNodeColor;
  showCompetitors: boolean;
  showSelf: boolean;
  timeLapse: boolean;
}

const BAND_CLASSES = ["bg-success", "bg-warning", "bg-danger"];

const Item: FC<{ swatch: string; children: string }> = ({ swatch, children }) => (
  <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
    <span className={cn("inline-block shrink-0", swatch)} aria-hidden />
    {children}
  </span>
);

/** Key strip under the network canvas: node shapes, highlights and the active line-colour layer. */
export const NetworkLegend: FC<NetworkLegendProps> = ({ view, signal, measure, nodeColor, showCompetitors, showSelf, timeLapse }) => {
  const s = getNetworkSignalOption(signal);
  const ecosystemColours = view === NetworkViews.ECOSYSTEMS && nodeColor === NetworkNodeColors.ECOSYSTEM;
  return (
    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 border-t border-border bg-card px-3.5 py-2 text-[11.5px] text-body">
      {view === NetworkViews.FLOW ? (
        <>
          <Item swatch="size-2.5 rounded-[3px] bg-chart-1">Buyer type</Item>
          <Item swatch="size-2.5 rounded-[3px] bg-chart-5">Category</Item>
          <Item swatch="size-2.5 rounded-[3px] bg-muted-foreground">Supplier</Item>
          {showCompetitors && <Item swatch="size-2.5 rounded-[3px] bg-chart-3">Competitor</Item>}
        </>
      ) : (
        <>
          <Item swatch={cn("size-2.5 rounded-full", ecosystemColours ? "bg-muted-foreground" : "bg-chart-1")}>Buyer</Item>
          <Item swatch={cn("size-2.5 rounded-[3px]", ecosystemColours ? "bg-muted-foreground" : "bg-chart-5")}>Supplier</Item>
          {showCompetitors && <Item swatch="size-2.5 rounded-[3px] border-[2.5px] border-chart-3">Competitor</Item>}
        </>
      )}
      {showSelf && <Item swatch="size-2.5 rounded-[3px] bg-chart-4">Your company</Item>}
      {s.bands ? (
        <>
          <span className="font-semibold text-foreground">{s.label}</span>
          {s.bands.map((b, i) => (
            <Item key={b} swatch={cn("h-1 w-[18px] rounded-sm", BAND_CLASSES[i])}>
              {b}
            </Item>
          ))}
          <Item swatch="h-1 w-[18px] rounded-sm bg-muted-foreground">not reported</Item>
        </>
      ) : (
        <span className="text-muted-foreground">Width = {measure === NetworkMeasures.PAID ? "paid" : "contracted"} value</span>
      )}
      {timeLapse && view !== NetworkViews.FLOW && <Item swatch="h-0 w-[18px] border-t border-dashed border-hairline-strong">Not yet signed</Item>}
    </div>
  );
};
