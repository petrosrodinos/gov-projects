import { Link } from "react-router-dom";
import { MapPin } from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import { ScorePill } from "@/components/ui/score-pill";
import { DeadlineIndicator } from "@/components/ui/deadline-indicator";
import { Money } from "@/components/ui/data-unavailable";
import { CpvTagList } from "@/components/ui/cpv-tag";
import { getRegionLabel } from "@/config/constants/dropdowns/shared/region.options";
import type { OpportunityListItem } from "@/features/procurement/interfaces/procurement.interfaces";
import { Routes } from "@/routes/routes";

/** Compact opportunity row for dashboard lists. */
export function OpportunityRow({ opportunity: o, showScore = true }: { opportunity: OpportunityListItem; showScore?: boolean }) {
  return (
    <Link to={Routes.opportunities.detail(o.id)} className="group flex gap-3 border-b border-border px-4 py-3 last:border-b-0 hover:bg-surface-soft focus-visible:bg-surface-soft focus-visible:outline-none">
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={o.status} />
          {o.status === "ACTIVE" && <DeadlineIndicator deadline={o.submission_deadline} compact />}
          {o.match?.project && (
            <span className="inline-flex items-center gap-1 text-caption text-muted-foreground">
              <span className="size-1.5 rounded-full" style={{ background: o.match.project.color ?? "var(--primary)" }} aria-hidden />
              {o.match.project.name}
            </span>
          )}
        </div>
        <p className="line-clamp-2 text-[14px] font-medium leading-snug text-foreground group-hover:text-primary" title={o.title}>
          {o.title}
        </p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
          <span className="truncate">{o.authority?.name ?? "Authority unavailable"}</span>
          {o.region_code && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3" /> {getRegionLabel(o.region_code)}
            </span>
          )}
          <Money value={o.estimated_value} compact className="font-medium text-foreground" />
          <CpvTagList codes={o.cpv_codes} max={1} />
        </div>
      </div>
      {showScore && o.match && <ScorePill score={o.match.score} label="Match" className="shrink-0 items-end" />}
    </Link>
  );
}
