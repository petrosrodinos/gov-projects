import type { FC, ReactNode } from "react";
import { Link } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { NetworkNodeKindOptions, NetworkStatLabels } from "@/config/constants/dropdowns/market/network-form.options";
import { getRegionLabel } from "@/config/constants/dropdowns/shared/region.options";
import { NetworkSignalKeys, type NetworkCluster, type NetworkInsights, type NetworkNodeDetail } from "@/features/analytics/interfaces/analytics.interfaces";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { formatMoney, formatNumber, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Routes } from "@/routes/routes";
import { signalBand, type SignalBand } from "@/pages/analytics/utils/network-signals.utils";

const BAND_CLASSES = ["bg-success", "bg-warning", "bg-danger"];

const Dot: FC<{ band: SignalBand }> = ({ band }) => <span className={cn("size-2 shrink-0 rounded-full", band == null ? "bg-muted-foreground" : BAND_CLASSES[band])} aria-hidden />;

const Stat: FC<{ label: string; value: ReactNode; band?: SignalBand; hasBand?: boolean }> = ({ label, value, band = null, hasBand }) => (
  <div className="flex min-w-0 flex-col gap-px bg-card px-2.5 py-2">
    <span className="text-[11px] text-muted-foreground">{label}</span>
    <span className="flex items-center gap-1.5 text-[15px] font-semibold tabular-nums text-foreground">
      {hasBand && <Dot band={band} />}
      {value}
    </span>
  </div>
);

const Title: FC<{ children: ReactNode }> = ({ children }) => <span className="text-overline text-muted-foreground">{children}</span>;

const Row: FC<{ onClick: () => void; pressed?: boolean; children: ReactNode }> = ({ onClick, pressed, children }) => (
  <button type="button" onClick={onClick} aria-pressed={pressed} className={cn("-mx-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-0.5 rounded-md px-2 py-1.5 text-left hover:bg-surface-soft", pressed && "bg-primary-soft")}>
    {children}
  </button>
);

const pct = (v: number | null) => (v == null ? "n/a" : formatPercent(v));

interface NodeDetailProps {
  detail: NetworkNodeDetail | undefined;
  loading: boolean;
  error?: string;
  isFocus: boolean;
  canExpand: boolean;
  expanded: boolean;
  showCompetitors: boolean;
  showSelf: boolean;
  onSelect: (id: string) => void;
  onFocus: (id: string) => void;
  onToggleExpand: (id: string) => void;
  onClear: () => void;
}

export const NetworkNodePanel: FC<NodeDetailProps> = ({ detail, loading, error, isFocus, canExpand, expanded, showCompetitors, showSelf, onSelect, onFocus, onToggleExpand, onClear }) => {
  if (loading)
    return (
      <div className="flex flex-col gap-3" role="status" aria-label="Loading details">
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-32 w-full" />
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-8 w-full" />
        ))}
      </div>
    );
  if (error || !detail)
    return (
      <div className="flex flex-col gap-3">
        <p className="text-[13px] text-muted-foreground">{error ?? "No details for this buyer or supplier in the current filters."}</p>
        <Button variant="outline" size="sm" onClick={onClear}>
          Back to insights
        </Button>
      </div>
    );
  const { node, stats, partners } = detail;
  const isBuyer = node.kind === "authority";
  const region = getRegionLabel(node.region_code);
  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-col gap-1.5">
        <Title>{isFocus ? "In the centre" : "Selected"}</Title>
        <span className="text-base leading-snug font-semibold text-foreground">{node.name}</span>
        <div className="flex flex-wrap gap-1.5">
          <span className="rounded-full border border-border bg-surface-soft px-2 py-0.5 text-[11px] font-medium">{node.authority_type ?? getDropdownOptionLabel(NetworkNodeKindOptions, node.kind)}</span>
          {region && <span className="rounded-full border border-border bg-surface-soft px-2 py-0.5 text-[11px] font-medium">{region}</span>}
          {node.is_competitor && <span className="rounded-full border border-chart-3 px-2 py-0.5 text-[11px] font-medium text-chart-3">Competitor</span>}
          {node.is_self && <span className="rounded-full border border-chart-4 px-2 py-0.5 text-[11px] font-medium text-chart-4">Your company</span>}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border">
        <Stat label="Value" value={formatMoney(node.total, true) ?? "—"} />
        <Stat label="Contracts" value={formatNumber(node.contracts) ?? "0"} />
        <Stat label={getDropdownOptionLabel(NetworkNodeKindOptions, isBuyer ? "supplier" : "authority") + "s"} value={formatNumber(stats.partners) ?? "0"} />
        <Stat label={isBuyer ? NetworkStatLabels.top_share_authority : NetworkStatLabels.top_share_supplier} value={pct(stats.top_share)} hasBand band={signalBand(NetworkSignalKeys.CONCENTRATION, stats.top_share)} />
        <Stat label={NetworkStatLabels.single_bid} value={pct(stats.single_bid)} hasBand band={signalBand(NetworkSignalKeys.SINGLE_BID, stats.single_bid)} />
        <Stat label={NetworkStatLabels.direct_award} value={pct(stats.direct_award)} hasBand band={signalBand(NetworkSignalKeys.DIRECT_AWARD, stats.direct_award)} />
        <Stat label={NetworkStatLabels.over_estimate} value={pct(stats.over_estimate)} hasBand band={signalBand(NetworkSignalKeys.OVER_ESTIMATE, stats.over_estimate)} />
        <Stat label={NetworkStatLabels.paid_ratio} value={pct(stats.paid_ratio)} hasBand band={signalBand(NetworkSignalKeys.PAID_RATIO, stats.paid_ratio)} />
      </div>
      {partners.length > 0 && (
        <div className="flex flex-col gap-0.5">
          <Title>Top {isBuyer ? "suppliers" : "buyers"}</Title>
          {partners.map((p) => (
            <Row key={p.id} onClick={() => onSelect(p.id)}>
              <span className="flex min-w-0 items-center gap-1.5 truncate text-[13px] text-foreground">
                {p.is_competitor && showCompetitors && <span className="size-2.5 shrink-0 rounded-[3px] border-[2.5px] border-chart-3" aria-label="Competitor" />}
                {p.is_self && showSelf && <span className="size-2.5 shrink-0 rounded-[3px] bg-chart-4" aria-label="Your company" />}
                <span className="truncate">{p.name}</span>
              </span>
              <span className="text-xs tabular-nums text-body">
                {formatMoney(p.value, true)} · {formatPercent(p.share)}
              </span>
              <span className="col-span-2 h-1 overflow-hidden rounded-sm bg-surface-soft">
                <span className="block h-full rounded-sm bg-primary" style={{ width: `${Math.max(2, p.share * 100)}%` }} />
              </span>
            </Row>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {!isFocus && (
          <Button size="sm" onClick={() => onFocus(node.id)}>
            Put in the centre
          </Button>
        )}
        {canExpand && (
          <Button size="sm" variant="outline" onClick={() => onToggleExpand(node.id)}>
            {expanded ? "Hide its connections" : "Show its connections"}
          </Button>
        )}
        <Button size="sm" variant="outline" asChild>
          <Link to={isBuyer ? Routes.authorities.detail(node.id) : Routes.suppliers.detail(node.id)}>
            Profile <ExternalLink />
          </Link>
        </Button>
        <Button size="sm" variant="ghost" onClick={onClear}>
          Back to insights
        </Button>
      </div>
    </div>
  );
};

interface InsightsPanelProps {
  insights: NetworkInsights | undefined;
  loading: boolean;
  showCompetitors: boolean;
  onFocus: (authorityId: string, select?: string) => void;
}

export const NetworkInsightsPanel: FC<InsightsPanelProps> = ({ insights, loading, showCompetitors, onFocus }) => {
  if (loading || !insights)
    return (
      <div className="flex flex-col gap-2" role="status" aria-label="Loading insights">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </div>
    );
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <Title>Open buyers</Title>
        <p className="mb-1 text-xs text-muted-foreground">Buyers that spread their spend across suppliers and see real competition.</p>
        {insights.open_buyers.length ? (
          insights.open_buyers.map((b) => (
            <Row key={b.authority.id} onClick={() => onFocus(b.authority.id)}>
              <span className="flex min-w-0 items-center gap-1.5 text-[13px] text-foreground">
                <Dot band={0} />
                <span className="truncate">{b.authority.name}</span>
              </span>
              <span className="text-xs tabular-nums text-body">{formatMoney(b.value, true)}</span>
              <span className="col-span-2 text-[11.5px] text-muted-foreground">
                Top supplier takes {formatPercent(b.top_share)} · single-bid {pct(b.single_bid)}
              </span>
            </Row>
          ))
        ) : (
          <p className="text-xs text-muted-foreground">None in this scope. Try a wider period or region.</p>
        )}
      </div>
      <div className="flex flex-col gap-0.5">
        <Title>Concentrated relationships</Title>
        <p className="mb-1 text-xs text-muted-foreground">Buyer and supplier pairs where one supplier takes most of the buyer's spend.</p>
        {insights.concentrated.length ? (
          insights.concentrated.map((c) => (
            <Row key={`${c.authority.id}-${c.supplier.id}`} onClick={() => onFocus(c.authority.id, c.supplier.id)}>
              <span className="flex min-w-0 items-center gap-1.5 text-[13px] text-foreground">
                <Dot band={2} />
                <span className="truncate">{c.authority.name}</span>
              </span>
              <span className="text-xs tabular-nums text-body">{formatPercent(c.share)}</span>
              <span className="col-span-2 truncate text-[11.5px] text-muted-foreground">
                → <span className={cn(c.supplier.is_competitor && showCompetitors && "font-semibold text-chart-3")}>{c.supplier.name}</span> · {formatNumber(c.contracts)} contracts
              </span>
            </Row>
          ))
        ) : (
          <p className="text-xs text-muted-foreground">None in this scope.</p>
        )}
      </div>
    </div>
  );
};

interface ClustersPanelProps {
  clusters: NetworkCluster[];
  colors: string[];
  selected: number | null;
  loading: boolean;
  onSelect: (index: number | null) => void;
}

export const NetworkClustersPanel: FC<ClustersPanelProps> = ({ clusters, colors, selected, loading, onSelect }) => {
  if (loading)
    return (
      <div className="flex flex-col gap-2" role="status" aria-label="Loading ecosystems">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-muted-foreground">Groups that mostly trade with each other. A high inside share means outsiders rarely win there. Click one to isolate it.</p>
      {clusters.length ? (
        <div className="flex flex-col gap-0.5">
          {clusters.map((c) => (
            <Row key={c.index} pressed={selected === c.index} onClick={() => onSelect(selected === c.index ? null : c.index)}>
              <span className="flex min-w-0 items-center gap-1.5 text-[13px] text-foreground">
                <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: colors[c.index] }} aria-hidden />
                <span className="truncate">{c.label}</span>
              </span>
              <span className="text-xs tabular-nums text-body">{formatMoney(c.internal_value, true)}</span>
              <span className="col-span-2 text-[11.5px] text-muted-foreground">
                {c.buyers} buyers · {c.suppliers} suppliers · {formatPercent(c.inside_share)} of their spend stays inside
              </span>
              <span className="col-span-2 h-1 overflow-hidden rounded-sm bg-surface-soft">
                <span className="block h-full rounded-sm" style={{ width: `${Math.min(100, c.inside_share * 100)}%`, background: colors[c.index] }} />
              </span>
            </Row>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Not enough connections to form ecosystems in this scope.</p>
      )}
    </div>
  );
};
