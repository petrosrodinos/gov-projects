import { useMemo, useRef, type FC } from "react";
import type { EChartsCoreOption } from "echarts/core";
import { EChart, type EChartInstance } from "@/components/ui/echart";
import { NetworkZoomControls } from "./network-zoom-controls";
import { Skeleton } from "@/components/ui/skeleton";
import { getNetworkSignalOption, NetworkNodeKindOptions } from "@/config/constants/dropdowns/market/network-form.options";
import { getRegionLabel } from "@/config/constants/dropdowns/shared/region.options";
import {
  NetworkNodeColors,
  NetworkSignalKeys,
  NetworkViews,
  type NetworkCluster,
  type NetworkEdge,
  type NetworkNode,
  type NetworkNodeColor,
  type NetworkSignalKey,
} from "@/features/analytics/interfaces/analytics.interfaces";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { formatMoney, formatNumber } from "@/lib/format";
import type { ChartTokens } from "@/pages/analytics/hooks/use-chart-tokens";
import { clusterPalette, escapeHtml, resetView, signalRowsHtml, tooltipBase, zoomBy } from "@/pages/analytics/utils/network-chart.utils";
import { useGraphLayout } from "@/pages/analytics/hooks/use-graph-layout";
import type { Point } from "@/pages/analytics/utils/network-layout.utils";
import { amountUpTo, signalColor } from "@/pages/analytics/utils/network-signals.utils";

/** Above this many nodes, marks shrink and update animations are turned off. */
const LARGE_GRAPH = 800;

type GraphMode = typeof NetworkViews.RELATIONSHIPS | typeof NetworkViews.ECOSYSTEMS;

interface NetworkGraphChartProps {
  mode: GraphMode;
  nodes: NetworkNode[];
  edges: NetworkEdge[];
  focus?: string | null;
  clusters?: NetworkCluster[];
  selectedCluster: number | null;
  selectedId: string | null;
  signal: NetworkSignalKey;
  showCompetitors: boolean;
  showSelf: boolean;
  labels: boolean;
  nodeColor: NetworkNodeColor;
  period: number | null;
  tokens: ChartTokens;
  onSelect: (id: string | null) => void;
  onDoubleClick: (id: string) => void;
}

/**
 * Network graph for the relationships (ego) and ecosystems views. Positions come from a
 * deterministic force layout cached per view, so changing layers or scrubbing the time-lapse
 * restyles the graph without moving it.
 */
export const NetworkGraphChart: FC<NetworkGraphChartProps> = ({
  mode,
  nodes,
  edges,
  focus,
  clusters = [],
  selectedCluster,
  selectedId,
  signal,
  showCompetitors,
  showSelf,
  labels,
  nodeColor,
  period,
  tokens: t,
  onSelect,
  onDoubleClick,
}) => {
  const isEco = mode === NetworkViews.ECOSYSTEMS;
  const large = nodes.length > LARGE_GRAPH;
  const chart = useRef<EChartInstance | null>(null);

  const layoutInput = useMemo(() => {
    const ids = nodes.map((n) => n.id);
    const maxE = edges.reduce((m, e) => Math.max(m, e.value), 1);
    const clusterOf = new Map(nodes.map((n) => [n.id, n.cluster ?? null]));
    // Ecosystem centres sit on a spiral sized to the graph so groups start apart.
    const ring = 150 * Math.max(1, Math.sqrt(nodes.length) / 10);
    const centers = new Map<number, Point>();
    if (isEco) clusters.forEach((c, i) => centers.set(c.index, { x: Math.cos(i * 2.399) * ring * Math.sqrt(i), y: Math.sin(i * 2.399) * ring * Math.sqrt(i) }));
    const seeds: Record<string, Point> = {};
    if (isEco) nodes.forEach((n) => (seeds[n.id] = n.cluster != null ? centers.get(n.cluster)! : { x: 0, y: ring * Math.sqrt(clusters.length + 1) }));
    const layoutEdges = edges.map((e) => {
      const same = clusterOf.get(e.source) != null && clusterOf.get(e.source) === clusterOf.get(e.target);
      const strength = 0.5 + Math.sqrt(e.value / maxE);
      return { a: e.source, b: e.target, w: isEco ? (same ? 1.4 : 0.35) * strength : strength };
    });
    return { ids, layoutEdges, seeds };
  }, [nodes, edges, clusters, isEco]);

  const { positions, pending } = useGraphLayout(
    isEco ? "eco" : `ego:${focus ?? ""}`,
    layoutInput.ids,
    layoutInput.layoutEdges,
    isEco ? { k: 36, gravity: 0.06, seeds: layoutInput.seeds } : { k: 75, gravity: 0.04, fixed: focus },
  );

  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  /**
   * The largest nodes are label candidates; overlapping labels are hidden by ECharts, so zooming
   * in reveals more names. Every other node shows its name on hover.
   */
  const labelled = useMemo(() => {
    const count = isEco ? 300 : 200;
    const pool = isEco && selectedCluster != null ? nodes.filter((n) => n.cluster === selectedCluster) : nodes;
    return new Set([...pool].sort((a, b) => b.total - a.total).slice(0, count).map((n) => n.id));
  }, [nodes, isEco, selectedCluster]);

  const option = useMemo<EChartsCoreOption>(() => {
    if (!positions) return {};
    const palette = clusterPalette(t);
    const clusterColor = (c: number | null | undefined) => (c == null ? t.muted : (palette[c] ?? t.muted));
    const maxT = nodes.reduce((m, n) => Math.max(m, n.total), 1);
    const liveEdge = edges.map((e) => amountUpTo(e.timeline, e.value, period));
    const maxLive = liveEdge.reduce((m, v) => Math.max(m, v), 1);
    // Many nodes need smaller marks to stay legible.
    const scale = large ? 0.6 : 1;

    const data = nodes.map((n) => {
      const p = positions.get(n.id) ?? { x: 0, y: 0 };
      const size = (isEco ? 7 + 30 * Math.sqrt(n.total / maxT) : 10 + 40 * Math.sqrt(n.total / maxT)) * scale;
      const active = amountUpTo(n.timeline, n.total, period) > 0;
      const off = isEco && selectedCluster != null && n.cluster !== selectedCluster;
      let color = isEco && nodeColor === NetworkNodeColors.ECOSYSTEM ? clusterColor(n.cluster) : n.kind === "authority" ? t.chart[0] : t.chart[4];
      if (n.is_self && showSelf) color = t.chart[3];
      const competitor = n.is_competitor && showCompetitors;
      const isFocus = n.id === focus;
      const selected = n.id === selectedId;
      const showLabel = isFocus || selected || (labels && !off && labelled.has(n.id));
      return {
        id: n.id,
        name: n.name,
        x: p.x,
        y: p.y,
        symbol: n.kind === "authority" ? "circle" : "roundRect",
        symbolSize: size,
        itemStyle: {
          color,
          opacity: off || !active ? 0.16 : 1,
          borderColor: competitor ? t.chart[2] : selected ? t.foreground : t.card,
          borderWidth: competitor ? 3 : selected ? 2.5 : 1.5,
          shadowBlur: isFocus ? 16 : 0,
          shadowColor: color,
        },
        label: { show: showLabel, fontWeight: isFocus ? 600 : 400, fontSize: isFocus ? 13 : 11 },
      };
    });

    const links = edges.map((e, i) => {
      const live = liveEdge[i];
      const ca = byId.get(e.source)?.cluster;
      const same = ca != null && ca === byId.get(e.target)?.cluster;
      const off = isEco && selectedCluster != null && !(same && ca === selectedCluster);
      const volume = signal === NetworkSignalKeys.VOLUME;
      const base = isEco && nodeColor === NetworkNodeColors.ECOSYSTEM && same ? clusterColor(ca) : t.hairlineStrong;
      return {
        source: e.source,
        target: e.target,
        raw: e,
        lineStyle: {
          width: live > 0 ? (isEco ? 0.4 : 1) + (isEco ? 6 : 10) * scale * Math.sqrt(live / maxLive) : 1,
          color: live > 0 ? signalColor(signal, e.signals, t, base) : t.border,
          opacity: off ? 0.04 : live <= 0 ? 0.5 : volume ? 0.55 : 0.9,
          type: live > 0 ? "solid" : "dashed",
          curveness: isEco ? 0.12 : 0.08,
        },
      };
    });

    const name = (id: string) => byId.get(id)?.name ?? "";
    return {
      animation: !large,
      animationDurationUpdate: 500,
      tooltip: tooltipBase(t, (p: { dataType?: string; data: { id?: string; raw?: NetworkEdge } }) => {
        if (p.dataType === "edge" && p.data.raw) {
          const e = p.data.raw;
          return `<b>${escapeHtml(name(e.source))}</b> → <b>${escapeHtml(name(e.target))}</b><br>${formatMoney(e.value, true)} · ${formatNumber(e.contracts)} contracts${signalRowsHtml(e.signals, signal, t)}`;
        }
        const n = p.data.id ? byId.get(p.data.id) : undefined;
        if (!n) return "";
        const meta = [n.authority_type ?? getDropdownOptionLabel(NetworkNodeKindOptions, n.kind), getRegionLabel(n.region_code)].filter(Boolean).join(" · ");
        return `<b>${escapeHtml(n.name)}</b><br><span style="color:${t.muted}">${escapeHtml(meta)}</span><br>${formatMoney(n.total, true)} · ${formatNumber(n.contracts)} contracts`;
      }),
      series: [
        {
          id: "net",
          type: "graph",
          layout: "none",
          roam: true,
          draggable: false,
          left: 40,
          top: 30,
          bottom: 64,
          right: labels ? 80 : 40,
          data,
          links,
          scaleLimit: { min: 0.2, max: 12 },
          label: { position: "right", color: t.foreground, fontFamily: "Inter, system-ui, sans-serif", fontSize: 11, textBorderColor: t.card, textBorderWidth: 3, formatter: "{b}", width: 180, overflow: "truncate" },
          labelLayout: { hideOverlap: true },
          emphasis: { focus: "adjacency", label: { show: true } },
          blur: { itemStyle: { opacity: 0.12 }, lineStyle: { opacity: 0.04 }, label: { show: false } },
        },
      ],
    };
  }, [nodes, edges, positions, byId, labelled, large, focus, selectedCluster, selectedId, signal, showCompetitors, showSelf, labels, nodeColor, period, t, isEco]);

  if (pending)
    return (
      <div className="absolute inset-4 flex flex-col gap-3" role="status" aria-label={`Arranging ${nodes.length} buyers and suppliers`}>
        <Skeleton className="h-full w-full" />
      </div>
    );

  return (
    <>
    <EChart
      onReady={(c) => (chart.current = c)}
      option={option}
      ariaLabel={
        isEco
          ? `Ecosystems of buyers and suppliers that mostly trade with each other. Lines coloured by ${getNetworkSignalOption(signal).label.toLowerCase()}.`
          : `Relationships of ${focus ? (byId.get(focus)?.name ?? "the selected node") : "the largest buyer"} with its counterparties.`
      }
      onClick={(e) => e.dataType === "node" && onSelect((e.data as { id: string }).id)}
      onDoubleClick={(e) => e.dataType === "node" && onDoubleClick((e.data as { id: string }).id)}
      onBlankClick={() => onSelect(null)}
    />
    <NetworkZoomControls onZoomIn={() => zoomBy(chart.current, 1.5)} onZoomOut={() => zoomBy(chart.current, 1 / 1.5)} onFit={() => resetView(chart.current, option)} />
    </>
  );
};
