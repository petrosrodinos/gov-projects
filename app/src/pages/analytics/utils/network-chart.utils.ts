import type { EChartsCoreOption } from "echarts/core";
import type { EChartInstance } from "@/components/ui/echart";
import { NetworkSignalOptions } from "@/config/constants/dropdowns/market/network-form.options";
import { NetworkSignalKeys, type NetworkSignalKey, type NetworkSignals } from "@/features/analytics/interfaces/analytics.interfaces";
import { formatPercent } from "@/lib/format";
import type { ChartTokens } from "../hooks/use-chart-tokens";
import { bandColor, signalBand } from "./network-signals.utils";

/** Zooms the first series (graph or Sankey with `roam`) around the current view centre. */
export const zoomBy = (chart: EChartInstance | null, factor: number) => {
  if (!chart) return;
  const series = (chart.getOption().series as { zoom?: number }[] | undefined)?.[0];
  chart.setOption({ series: [{ zoom: (series?.zoom ?? 1) * factor }] });
};

/** Back to the initial, whole-network view (re-applying the option clears pan and zoom). */
export const resetView = (chart: EChartInstance | null, option: EChartsCoreOption) => chart?.setOption(option, { notMerge: true });

/** Ecosystem colours, by cluster index. */
export const clusterPalette = (t: ChartTokens) => [t.chart[0], t.chart[2], t.chart[3], t.chart[5], t.chart[1], t.chart[4], t.primary, t.danger];

export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Shared ECharts tooltip styling (theme-aware). */
export const tooltipBase = <P>(t: ChartTokens, formatter: (params: P) => string) => ({
  trigger: "item",
  confine: true,
  backgroundColor: t.card,
  borderColor: t.border,
  padding: [8, 10],
  textStyle: { color: t.foreground, fontFamily: "Inter, system-ui, sans-serif", fontSize: 12 },
  extraCssText: "box-shadow:0 8px 24px rgba(15,23,42,.14);border-radius:8px;max-width:320px;white-space:normal;",
  formatter,
});

/** All signals of a flow/edge as tooltip rows, the active layer in bold. */
export const signalRowsHtml = (signals: NetworkSignals, active: NetworkSignalKey, t: ChartTokens) =>
  `<div style="margin-top:6px;display:flex;flex-direction:column;gap:2px;color:${t.body}">${NetworkSignalOptions.filter((o) => o.id !== NetworkSignalKeys.VOLUME)
    .map((o) => {
      const v = signals[o.id as keyof NetworkSignals];
      return `<div style="display:flex;justify-content:space-between;gap:16px;${o.id === active ? "font-weight:600;" : ""}"><span><span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${bandColor(signalBand(o.id, v), t)};margin-right:6px"></span>${o.label}</span><span>${v == null ? "n/a" : formatPercent(v)}</span></div>`;
    })
    .join("")}</div>`;
