import { useMemo, useRef, type FC } from "react";
import type { EChartsCoreOption } from "echarts/core";
import { EChart, type EChartInstance } from "@/components/ui/echart";
import { resetView, zoomBy } from "@/pages/analytics/utils/network-chart.utils";
import { NetworkZoomControls } from "./network-zoom-controls";
import { getNetworkSignalOption } from "@/config/constants/dropdowns/market/network-form.options";
import { NetworkSignalKeys, type NetworkFlow, type NetworkFlowLink, type NetworkFlowNode, type NetworkSignalKey } from "@/features/analytics/interfaces/analytics.interfaces";
import { formatMoney, formatNumber } from "@/lib/format";
import type { ChartTokens } from "@/pages/analytics/hooks/use-chart-tokens";
import { escapeHtml, signalRowsHtml, tooltipBase } from "@/pages/analytics/utils/network-chart.utils";
import { amountUpTo, signalColor } from "@/pages/analytics/utils/network-signals.utils";

interface NetworkFlowChartProps {
  data: NetworkFlow;
  signal: NetworkSignalKey;
  showCompetitors: boolean;
  showSelf: boolean;
  labels: boolean;
  period: number | null;
  activeType?: string;
  activeCpv?: string;
  tokens: ChartTokens;
  narrow: boolean;
  onNodeClick: (node: NetworkFlowNode) => void;
}

/**
 * Sankey: buyer types → CPV divisions → suppliers. Lines are coloured by the active signal layer.
 * Every supplier has its own row; the canvas fills the screen and the mouse wheel zooms (drag to
 * pan), so thousands of rows stay navigable.
 */
export const NetworkFlowChart: FC<NetworkFlowChartProps> = ({ data, signal, showCompetitors, showSelf, labels, period, activeType, activeCpv, tokens: t, narrow, onNodeClick }) => {
  const byId = useMemo(() => new Map(data.nodes.map((n) => [n.id, n])), [data.nodes]);
  const chart = useRef<EChartInstance | null>(null);
  const tallest = useMemo(() => Math.max(1, ...[0, 1, 2].map((c) => data.nodes.filter((n) => n.column === c).length)), [data.nodes]);
  const dense = tallest > 60;

  const option = useMemo<EChartsCoreOption>(() => {
    const links = data.links.map((l) => ({ link: l, value: amountUpTo(l.timeline, l.value, period) })).filter((l) => l.value > 0);
    const used = new Set(links.flatMap((l) => [l.link.source, l.link.target]));
    const colorOf = (n: NetworkFlowNode) => {
      if (n.is_self && showSelf) return t.chart[3];
      if (n.is_competitor && showCompetitors) return t.chart[2];
      if (n.kind === "authority_type") return t.chart[0];
      if (n.kind === "cpv") return t.chart[4];
      if (n.kind === "supplier") return t.muted;
      return t.hairlineStrong;
    };
    const nodes = data.nodes
      .filter((n) => used.has(n.id))
      .sort((a, b) => b.total - a.total)
      .map((n) => {
        const active = (n.kind === "authority_type" && n.key === activeType) || (n.kind === "cpv" && n.key === activeCpv);
        const color = colorOf(n);
        return { name: n.id, depth: n.column, itemStyle: { color, borderColor: active ? t.foreground : color, borderWidth: active ? 2 : 0 } };
      });
    const volume = signal === NetworkSignalKeys.VOLUME;
    const sankeyLinks = links.map(({ link, value }) => ({
      source: link.source,
      target: link.target,
      value,
      raw: link,
      lineStyle: volume ? { color: "source", opacity: 0.22 } : { color: signalColor(signal, link.signals, t, t.muted), opacity: 0.5 },
    }));
    const label = (id: string) => byId.get(id)?.label ?? id;

    return {
      animationDurationUpdate: 450,
      tooltip: tooltipBase(t, (p: { dataType?: string; name: string; value: number; data: { raw?: NetworkFlowLink } }) => {
        if (p.dataType === "edge" && p.data.raw) {
          const l = p.data.raw;
          return `<b>${escapeHtml(label(l.source))} → ${escapeHtml(label(l.target))}</b><br>${formatMoney(p.value, true)} · ${formatNumber(l.contracts)} contracts${signalRowsHtml(l.signals, signal, t)}`;
        }
        const n = byId.get(p.name);
        const hint = n?.kind === "supplier" ? "Click to open relationships" : n?.kind === "authority_type" || n?.kind === "cpv" ? "Click to filter by it" : "";
        return `<b>${escapeHtml(label(p.name))}</b><br>${formatMoney(p.value, true)}${hint ? `<br><span style="color:${t.muted}">${hint}</span>` : ""}`;
      }),
      series: [
        {
          id: "flow",
          type: "sankey",
          left: 8,
          top: 16,
          bottom: 56,
          right: labels ? (narrow ? 120 : 220) : 12,
          nodeWidth: 12,
          nodeGap: dense ? 1 : 9,
          layoutIterations: dense ? 0 : 32,
          nodeAlign: "justify",
          draggable: false,
          // Wheel zooms, drag pans. Deep zoom is allowed so single rows of a dense flow become readable.
          roam: true,
          scaleLimit: { min: 1, max: Math.max(12, tallest / 8) },
          data: nodes,
          links: sankeyLinks,
          emphasis: { focus: "adjacency" },
          labelLayout: { hideOverlap: true },
          lineStyle: { curveness: 0.5 },
          label: {
            show: labels,
            color: t.foreground,
            fontFamily: "Inter, system-ui, sans-serif",
            fontSize: dense ? 10 : narrow ? 10.5 : 12,
            textBorderColor: t.card,
            textBorderWidth: 3,
            width: narrow ? 110 : 210,
            overflow: "truncate",
            formatter: (p: { name: string; value: number }) => `${label(p.name)}  {v|${formatMoney(p.value, true) ?? ""}}`,
            rich: { v: { color: t.muted, fontSize: narrow ? 10 : 11 } },
          },
        },
      ],
    };
  }, [data, byId, dense, tallest, signal, showCompetitors, showSelf, labels, period, activeType, activeCpv, t, narrow]);

  return (
    <>
      <EChart
        onReady={(c) => (chart.current = c)}
        option={option}
        ariaLabel={`Money flow from buyer types through categories to ${tallest} suppliers. Scroll to zoom, drag to pan. Lines coloured by ${getNetworkSignalOption(signal).label.toLowerCase()}.`}
        onClick={(e) => {
          if (e.dataType !== "node") return;
          const n = byId.get(e.name);
          if (n) onNodeClick(n);
        }}
      />
      <NetworkZoomControls onZoomIn={() => zoomBy(chart.current, 1.5)} onZoomOut={() => zoomBy(chart.current, 1 / 1.5)} onFit={() => resetView(chart.current, option)} />
    </>
  );
};
