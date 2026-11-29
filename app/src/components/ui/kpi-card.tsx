import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { InfoTip } from "@/components/ui/info-tip";

interface KpiCardProps {
  label: string;
  value: ReactNode;
  caption?: ReactNode;
  /** Explanation shown in a tooltip next to the label. */
  info?: ReactNode;
  icon?: React.ElementType;
  to?: string;
  loading?: boolean;
  className?: string;
}

/** Overline label + tabular KPI value (DESIGN.MD kpi-card). */
export function KpiCard({ label, value, caption, info, icon: Icon, to, loading, className }: KpiCardProps) {
  const body = (
    <div className={cn("h-full rounded-lg border border-border bg-card px-5 py-4 transition-shadow", to && "hover:shadow-lift", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5">
          <span className="text-overline text-muted-foreground">{label}</span>
          {info && <InfoTip label={`About ${label}`}>{info}</InfoTip>}
        </span>
        {Icon && <Icon className="size-4 text-muted-foreground" aria-hidden />}
      </div>
      {loading ? <Skeleton className="mt-2 h-8 w-24" /> : <div className="text-kpi mt-1.5 text-foreground">{value}</div>}
      {caption && <div className="mt-1 text-caption text-muted-foreground">{caption}</div>}
    </div>
  );
  return to ? (
    <Link to={to} className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg">
      {body}
    </Link>
  ) : (
    body
  );
}
