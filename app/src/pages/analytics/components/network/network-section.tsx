import { useEffect, useMemo, useRef, useState, type FC } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertTriangle, CalendarRange, Layers, ListOrdered, Maximize2, Minimize2, SearchX } from "lucide-react";
import { AnalyticsMonthsOptions } from "@/config/constants/dropdowns/market/market-form.options";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { EntityCombobox } from "@/components/ui/entity-combobox";
import { FilterChip } from "@/components/ui/filter-chip";
import { InfoTip } from "@/components/ui/info-tip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getNetworkSignalOption, NetworkMinValueOptions, NetworkNodeKindOptions, NetworkTopOptions, NetworkViewOptions } from "@/config/constants/dropdowns/market/network-form.options";
import { useNetworkEcosystems, useNetworkFlow, useNetworkInsights, useNetworkNode, useNetworkRelationships } from "@/features/analytics/hooks/use-analytics";
import {
  NetworkMeasures,
  NetworkNodeColors,
  NetworkSignalKeys,
  NetworkViews,
  type NetworkFlowNode,
  type NetworkMeasure,
  type NetworkNodeColor,
  type NetworkQuery,
  type NetworkSignalKey,
  type NetworkView,
} from "@/features/analytics/interfaces/analytics.interfaces";
import { useAuthorities, useAuthorityTypes, useSuppliers } from "@/features/reference/hooks/use-reference";
import { useIsMobile } from "@/hooks/use-mobile";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { cn } from "@/lib/utils";
import { useChartTokens } from "@/pages/analytics/hooks/use-chart-tokens";
import { useNetworkTimeline } from "@/pages/analytics/hooks/use-network-timeline";
import { clusterPalette } from "@/pages/analytics/utils/network-chart.utils";
import { NetworkClustersPanel, NetworkInsightsPanel, NetworkNodePanel } from "./network-detail-panel";
import { NetworkFlowChart } from "./network-flow-chart";
import { NetworkGraphChart } from "./network-graph-chart";
import { NetworkLayersPanel } from "./network-layers-panel";
import { NetworkLegend } from "./network-legend";
import { NetworkSummaryBar } from "./network-summary-bar";
import { NetworkTimeline } from "./network-timeline";

interface NetworkSectionProps {
  months: number;
  /** Shares the page's period setting (URL `months`), so both filters stay in sync. */
  onMonthsChange: (months: string) => void;
  projectId?: string;
  region?: string[];
}

const pick = <T extends string>(value: string | null, allowed: readonly T[], fallback: T): T => (allowed.includes(value as T) ? (value as T) : fallback);
const VIEWS = Object.values(NetworkViews);
const SIGNALS = Object.values(NetworkSignalKeys);
const MEASURES = Object.values(NetworkMeasures);
const NODE_COLORS = Object.values(NetworkNodeColors);
const MAX_EXPANDED = 10;

/**
 * Market network workspace: a full-height canvas with three views (money flow, relationships,
 * ecosystems). Filters sit in the toolbar, display layers in a popover, details / insights /
 * ecosystems in a collapsible side panel, and the time-lapse below the canvas. Can expand to
 * full screen. View, layers and filters live in the URL so a view can be bookmarked or shared.
 */
export const NetworkSection: FC<NetworkSectionProps> = ({ months, onMonthsChange, projectId, region }) => {
  const [params, setParams] = useSearchParams();
  const view = pick<NetworkView>(params.get("view"), VIEWS, NetworkViews.FLOW);
  const signal = pick<NetworkSignalKey>(params.get("signal"), SIGNALS, NetworkSignalKeys.VOLUME);
  const measure = pick<NetworkMeasure>(params.get("measure"), MEASURES, NetworkMeasures.VALUE);
  const nodeColor = pick<NetworkNodeColor>(params.get("ncolor"), NODE_COLORS, NetworkNodeColors.ECOSYSTEM);
  const focusParam = params.get("focus") ?? undefined;
  const expand = useMemo(() => (params.get("expand") ?? "").split(",").filter(Boolean), [params]);
  const authorityType = params.get("atype") ?? "all";
  const minValue = NetworkMinValueOptions.some((o) => o.id === params.get("min")) ? params.get("min")! : "0";
  const cpv = params.get("cpv") ?? undefined;
  const top = NetworkTopOptions.some((o) => o.id === params.get("top")) ? params.get("top")! : "all";

  const [showCompetitors, setShowCompetitors] = useState(true);
  const [showSelf, setShowSelf] = useState(true);
  const [labels, setLabels] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedCluster, setSelectedCluster] = useState<number | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const detailsRef = useRef<HTMLElement>(null);

  const update = (patch: Record<string, string | null | undefined>) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v == null || v === "" ? next.delete(k) : next.set(k, v)));
    setParams(next, { replace: true });
  };

  const query: NetworkQuery = useMemo(
    () => ({
      months,
      project_id: projectId,
      region,
      cpv: cpv ? [cpv] : undefined,
      authority_type: authorityType === "all" ? undefined : authorityType,
      min_value: Number(minValue) || undefined,
      measure,
    }),
    [months, projectId, region, cpv, authorityType, minValue, measure],
  );
  // "Largest N" shapes what is drawn; the summary, insights and node details always use the full scope.
  const viewQuery: NetworkQuery = useMemo(() => ({ ...query, top: top === "all" ? undefined : Number(top) }), [query, top]);

  const insights = useNetworkInsights(query);
  const flow = useNetworkFlow(viewQuery, view === NetworkViews.FLOW);
  const relationships = useNetworkRelationships({ ...viewQuery, focus: focusParam, expand }, view === NetworkViews.RELATIONSHIPS);
  const ecosystems = useNetworkEcosystems(viewQuery, view === NetworkViews.ECOSYSTEMS);
  const active = view === NetworkViews.FLOW ? flow : view === NetworkViews.RELATIONSHIPS ? relationships : ecosystems;
  const periods = active.data?.periods ?? [];
  const timeline = useNetworkTimeline(periods.length);
  const node = useNetworkNode(selectedId, query);
  const tokens = useChartTokens();
  const narrow = useIsMobile();

  const { data: authorityTypes = [] } = useAuthorityTypes();
  const { data: authorities = [], isPending: authoritiesPending } = useAuthorities(searchOpen);
  const { data: suppliers = [], isPending: suppliersPending } = useSuppliers(searchOpen);
  const searchOptions = useMemo(
    () => [
      ...authorities.map((a) => ({ id: a.id, name: a.name, meta: getDropdownOptionLabel(NetworkNodeKindOptions, "authority") })),
      ...suppliers.map((s) => ({ id: s.id, name: s.name, meta: getDropdownOptionLabel(NetworkNodeKindOptions, "supplier") })),
    ],
    [authorities, suppliers],
  );

  const focus = relationships.data?.focus ?? focusParam ?? null;
  const ecoData = ecosystems.data;
  useEffect(() => setSelectedCluster(null), [ecoData]);

  // Full screen: Esc leaves it, and the page behind must not scroll.
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !e.defaultPrevented && setFullscreen(false);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [fullscreen]);

  const select = (id: string | null) => setSelectedId(id);
  const goFocus = (id: string, then?: string) => {
    update({ view: NetworkViews.RELATIONSHIPS, focus: id, expand: null });
    select(then ?? id);
  };
  const toggleExpand = (id: string) => {
    const next = expand.includes(id) ? expand.filter((x) => x !== id) : [...expand, id].slice(-MAX_EXPANDED);
    update({ expand: next.join(",") || null });
  };
  const onFlowNodeClick = (n: NetworkFlowNode) => {
    if (n.kind === "authority_type" && n.key) update({ atype: authorityType === n.key ? null : n.key });
    else if (n.kind === "cpv" && n.key) update({ cpv: cpv === n.key ? null : n.key });
    else if (n.kind === "supplier" && n.key) goFocus(n.key);
  };
  const changeView = (v: string) => {
    update({ view: v === NetworkViews.FLOW ? null : v });
    setSelectedId(null);
    setSelectedCluster(null);
  };

  const viewOption = NetworkViewOptions.find((o) => o.id === view)!;
  const isEmpty = !!active.data && (view === NetworkViews.FLOW ? !flow.data?.links.length : view === NetworkViews.RELATIONSHIPS ? !relationships.data?.nodes.length : !ecosystems.data?.nodes.length);
  const palette = clusterPalette(tokens);
  const cpvLabel = cpv ? (flow.data?.nodes.find((n) => n.kind === "cpv" && n.key === cpv)?.label ?? `CPV ${cpv}`) : null;
  const nodeCount = view === NetworkViews.FLOW ? (flow.data?.nodes.length ?? 0) : view === NetworkViews.RELATIONSHIPS ? (relationships.data?.nodes.length ?? 0) : (ecoData?.nodes.length ?? 0);

  return (
    <div className="space-y-4">
    {/* Edge to edge: the workspace cancels the page's side padding. */}
    <section
      aria-label="Market network"
      className={cn("flex flex-col bg-card", fullscreen ? "fixed inset-0 z-50" : "-mx-4 border-y border-border md:-mx-6")}
    >
      {/* Toolbar: view, filters, display controls */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <Tabs value={view} onValueChange={changeView}>
          <TabsList className="max-w-full overflow-x-auto">
            {NetworkViewOptions.map((o) => (
              <TabsTrigger key={o.id} value={o.id}>
                {o.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <InfoTip label={`About ${viewOption.label}`}>{viewOption.description}</InfoTip>
        <span className="mx-1 hidden h-6 w-px bg-border md:block" aria-hidden />
        <Select value={String(months)} onValueChange={onMonthsChange}>
          <SelectTrigger className="h-8 w-[150px] bg-card text-[13px]" aria-label="Period">
            <CalendarRange className="size-3.5 text-muted-foreground" aria-hidden />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {AnalyticsMonthsOptions.map((o) => (
              <SelectItem key={o.id} value={o.id}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={top} onValueChange={(v) => update({ top: v === "all" ? null : v })}>
          <SelectTrigger className="h-8 w-[185px] bg-card text-[13px]" aria-label="How many buyers and suppliers to show">
            <ListOrdered className="size-3.5 text-muted-foreground" aria-hidden />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {NetworkTopOptions.map((o) => (
              <SelectItem key={o.id} value={o.id}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={authorityType} onValueChange={(v) => update({ atype: v === "all" ? null : v })}>
          <SelectTrigger className="h-8 w-[170px] bg-card text-[13px]" aria-label="Buyer type">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All buyer types</SelectItem>
            {authorityType !== "all" && !authorityTypes.some((t) => t.value === authorityType) && <SelectItem value={authorityType}>{authorityType}</SelectItem>}
            {authorityTypes.map((t) => (
              <SelectItem key={t.value} value={t.value}>
                {t.value}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={minValue} onValueChange={(v) => update({ min: v === "0" ? null : v })}>
          <SelectTrigger className="h-8 w-[160px] bg-card text-[13px]" aria-label="Minimum contract value">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {NetworkMinValueOptions.map((o) => (
              <SelectItem key={o.id} value={o.id}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <EntityCombobox
          id="network-focus"
          className="w-[250px] max-w-full [&_button]:h-8 [&_button]:text-[13px]"
          placeholder="Put a buyer or supplier in the centre"
          value={view === NetworkViews.RELATIONSHIPS ? (focus ?? undefined) : undefined}
          valueLabel={relationships.data?.nodes.find((n) => n.id === focus)?.name}
          options={searchOptions}
          loading={searchOpen && (authoritiesPending || suppliersPending)}
          onOpenChange={(o) => o && setSearchOpen(true)}
          onChange={(o) => o && goFocus(o.id)}
        />
        <div className="ml-auto flex items-center gap-1">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5">
                <Layers className="size-4" />
                Layers
                {signal !== NetworkSignalKeys.VOLUME && <span className="max-w-[140px] truncate rounded bg-primary-soft px-1.5 py-0.5 text-[11px] font-medium text-primary">{getNetworkSignalOption(signal).label}</span>}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-[320px] p-0">
              <NetworkLayersPanel
                signal={signal}
                onSignalChange={(v) => update({ signal: v === NetworkSignalKeys.VOLUME ? null : v })}
                measure={measure}
                onMeasureChange={(v) => update({ measure: v === NetworkMeasures.VALUE ? null : v })}
                nodeColor={nodeColor}
                onNodeColorChange={(v) => update({ ncolor: v === NetworkNodeColors.ECOSYSTEM ? null : v })}
                showNodeColor={view === NetworkViews.ECOSYSTEMS}
                showCompetitors={showCompetitors}
                onShowCompetitorsChange={setShowCompetitors}
                showSelf={showSelf}
                onShowSelfChange={setShowSelf}
                labels={labels}
                onLabelsChange={setLabels}
              />
            </PopoverContent>
          </Popover>
          <Button variant="ghost" size="icon" className="size-8" onClick={() => setFullscreen((f) => !f)} aria-pressed={fullscreen} aria-label={fullscreen ? "Exit full screen" : "Full screen"}>
            {fullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
          </Button>
        </div>
      </div>

      <NetworkSummaryBar summary={insights.data?.summary} loading={insights.isPending} measure={measure}>
        {authorityType !== "all" && <FilterChip label={`Buyer type: ${authorityType}`} onRemove={() => update({ atype: null })} />}
        {cpvLabel && <FilterChip label={`Category: ${cpvLabel}`} onRemove={() => update({ cpv: null })} />}
        {nodeCount > 0 && <span className="text-xs text-muted-foreground tabular-nums">{nodeCount.toLocaleString("el-GR")} nodes on canvas</span>}
      </NetworkSummaryBar>

      {/*
        The canvas fills the screen height (the whole window in full screen). Every view zooms
        with the mouse wheel and pans by dragging, so all data is reachable without page scrolling.
      */}
      <div className={cn("relative flex", fullscreen ? "min-h-0 flex-1" : "h-[calc(100dvh-11rem)] min-h-[560px]")}>
        <div className="relative min-w-0 flex-1">
          {active.isError ? (
            <EmptyState icon={AlertTriangle} title="Network unavailable" description={active.error.message} className="h-full" />
          ) : active.isPending ? (
            <Skeleton className="absolute inset-4" />
          ) : isEmpty ? (
            <EmptyState icon={SearchX} title="No contracts match these filters" description="Widen the period or remove a filter." className="h-full" />
          ) : (
            <>
              {view === NetworkViews.FLOW && flow.data && (
                <NetworkFlowChart
                  data={flow.data}
                  signal={signal}
                  showCompetitors={showCompetitors}
                  showSelf={showSelf}
                  labels={labels}
                  period={timeline.period}
                  activeType={authorityType === "all" ? undefined : authorityType}
                  activeCpv={cpv}
                  tokens={tokens}
                  narrow={narrow}
                  onNodeClick={onFlowNodeClick}
                />
              )}
              {view === NetworkViews.RELATIONSHIPS && relationships.data && (
                <NetworkGraphChart
                  mode={NetworkViews.RELATIONSHIPS}
                  nodes={relationships.data.nodes}
                  edges={relationships.data.edges}
                  focus={relationships.data.focus}
                  selectedCluster={null}
                  selectedId={selectedId}
                  signal={signal}
                  showCompetitors={showCompetitors}
                  showSelf={showSelf}
                  labels={labels}
                  nodeColor={NetworkNodeColors.KIND}
                  period={timeline.period}
                  tokens={tokens}
                  onSelect={select}
                  onDoubleClick={(id) => id !== focus && toggleExpand(id)}
                />
              )}
              {view === NetworkViews.ECOSYSTEMS && ecoData && (
                <NetworkGraphChart
                  mode={NetworkViews.ECOSYSTEMS}
                  nodes={ecoData.nodes}
                  edges={ecoData.edges}
                  clusters={ecoData.clusters}
                  selectedCluster={selectedCluster}
                  selectedId={selectedId}
                  signal={signal}
                  showCompetitors={showCompetitors}
                  showSelf={showSelf}
                  labels={labels}
                  nodeColor={nodeColor}
                  period={timeline.period}
                  tokens={tokens}
                  onSelect={select}
                  onDoubleClick={(id) => goFocus(id)}
                />
              )}
            </>
          )}
        </div>
      </div>

      <NetworkLegend view={view} signal={signal} measure={measure} nodeColor={nodeColor} showCompetitors={showCompetitors} showSelf={showSelf} timeLapse={timeline.period != null} />

      <NetworkTimeline periods={periods} period={timeline.period} playing={timeline.playing} onPlay={timeline.play} onPause={timeline.stop} onSeek={timeline.seek} />
    </section>

    {/* Details and insights sit below the canvas, full width, so the canvas keeps every pixel. */}
    {!fullscreen && (
      <div className="grid gap-4 lg:grid-cols-2">
        {selectedId && (
          <section ref={detailsRef} className="rounded-lg border border-border bg-card px-4 py-3.5" aria-label="Details" aria-live="polite">
            <NetworkNodePanel
              detail={node.data}
              loading={node.isPending}
              error={node.error?.message}
              isFocus={view === NetworkViews.RELATIONSHIPS && selectedId === focus}
              canExpand={view === NetworkViews.RELATIONSHIPS && selectedId !== focus && !!relationships.data?.nodes.some((n) => n.id === selectedId)}
              expanded={expand.includes(selectedId)}
              showCompetitors={showCompetitors}
              showSelf={showSelf}
              onSelect={select}
              onFocus={(id) => goFocus(id)}
              onToggleExpand={toggleExpand}
              onClear={() => setSelectedId(null)}
            />
          </section>
        )}
        <section className={cn("rounded-lg border border-border bg-card px-4 py-3.5", !selectedId && "lg:col-span-2")} aria-label={view === NetworkViews.ECOSYSTEMS ? "Ecosystems in scope" : "Where to look"}>
          <h2 className="text-card-title mb-3">{view === NetworkViews.ECOSYSTEMS ? "Ecosystems in scope" : "Where to look"}</h2>
          {view === NetworkViews.ECOSYSTEMS ? (
            <NetworkClustersPanel clusters={ecoData?.clusters ?? []} colors={palette} selected={selectedCluster} loading={ecosystems.isPending} onSelect={setSelectedCluster} />
          ) : (
            <NetworkInsightsPanel insights={insights.data} loading={insights.isPending} showCompetitors={showCompetitors} onFocus={goFocus} />
          )}
        </section>
      </div>
    )}
    </div>
  );
};
