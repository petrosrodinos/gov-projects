import type { FC, ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { InfoTip } from "@/components/ui/info-tip";
import { Skeleton } from "@/components/ui/skeleton";
import { NetworkMeasures, type NetworkInsights, type NetworkMeasure } from "@/features/analytics/interfaces/analytics.interfaces";
import { formatMoney, formatNumber, formatPercent } from "@/lib/format";

interface NetworkSummaryBarProps {
  summary: NetworkInsights["summary"] | undefined;
  loading: boolean;
  measure: NetworkMeasure;
  children?: ReactNode;
}

const Stat: FC<{ label: string; value: ReactNode; info?: string }> = ({ label, value, info }) => (
  <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
    <span className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{label}</span>
    <span className="text-[13px] font-semibold tabular-nums text-foreground">{value}</span>
    {info && <InfoTip label={`About ${label}`}>{info}</InfoTip>}
  </span>
);

/** One-line totals for the current network scope; leaves the vertical space to the canvas. */
export const NetworkSummaryBar: FC<NetworkSummaryBarProps> = ({ summary: s, loading, measure, children }) => (
  <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-b border-border bg-surface-soft px-3.5 py-2">
    {loading || !s ? (
      <Skeleton className="h-4 w-[420px] max-w-full" />
    ) : (
      <>
        <Stat label={measure === NetworkMeasures.PAID ? "Paid" : "Contracted"} value={formatMoney(s.value, true) ?? "—"} info="Excluding VAT." />
        <Stat label="Contracts" value={formatNumber(s.contracts) ?? "0"} />
        <Stat label="Buyers" value={formatNumber(s.buyers) ?? "0"} />
        <Stat label="Suppliers" value={formatNumber(s.suppliers) ?? "0"} />
        <Stat label="Single-bid" value={s.single_bid == null ? "n/a" : formatPercent(s.single_bid)} info="Share of contracts with one bid, among contracts that report the number of bids." />
        <Stat label="Direct awards" value={s.direct_award == null ? "n/a" : formatPercent(s.direct_award)} info="Share of contracts awarded by direct or negotiated procedure." />
        {s.sampled && (
          <span className="inline-flex items-center gap-1.5 text-xs text-warning">
            <AlertTriangle className="size-3.5" aria-hidden />
            Most recent 60.000 records only
            <InfoTip label="About sampling">The network uses the 60.000 most recent contracts and payments in scope. Choose a shorter period, a project or a region for exact figures.</InfoTip>
          </span>
        )}
      </>
    )}
    {children && <span className="ml-auto flex flex-wrap items-center gap-2">{children}</span>}
  </div>
);
