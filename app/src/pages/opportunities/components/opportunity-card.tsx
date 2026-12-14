import type { FC } from "react";
import { Link } from "react-router-dom";
import { Building2, MapPin } from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import { InvitationOnlyBadge } from "@/components/ui/invitation-only-badge";
import { DeadlineIndicator } from "@/components/ui/deadline-indicator";
import { Money } from "@/components/ui/data-unavailable";
import { CpvTagList } from "@/components/ui/cpv-tag";
import { ScorePill } from "@/components/ui/score-pill";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Routes } from "@/routes/routes";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { SourceCodeOptions } from "@/config/constants/dropdowns/procurement/procurement-type-form.options";
import { RiskLevelFormOptions } from "@/config/constants/dropdowns/procurement/workflow-form.options";
import { getRegionLabel } from "@/config/constants/dropdowns/shared/region.options";
import type { OpportunityListItem } from "@/features/procurement/interfaces/procurement.interfaces";
import { cn } from "@/lib/utils";
import { OpportunityActions } from "./opportunity-actions";
import { isBiddable } from "@/pages/opportunities/utils/opportunity-display";

const RISK_TONE: Record<string, string> = { LOW: "text-success", MEDIUM: "text-warning", HIGH: "text-danger" };

export const ProjectTag: FC<{ name: string; color?: string | null }> = ({ name }) => (
  <span className="inline-flex max-w-[180px] items-center gap-1 rounded-full border border-border bg-surface-soft px-2 py-0.5 text-[11px] font-medium text-body">
    <span className="size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
    <span className="truncate">{name}</span>
  </span>
);

/** DESIGN.MD opportunity-card: status · source · deadline / title / authority + location / value, CPV, project / score + risk / actions. */
export const OpportunityCard: FC<{ item: OpportunityListItem; cpvLabels?: Record<string, string> }> = ({ item, cpvLabels }) => {
  const location = [item.city, getRegionLabel(item.region_code)].filter(Boolean).join(", ");
  const closed = !isBiddable(item);
  return (
    <article className="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-card p-4 transition-shadow hover:shadow-lift">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <StatusBadge status={item.status} />
        {item.invitation_only && <InvitationOnlyBadge />}
        <span className="text-caption text-muted-foreground">{getDropdownOptionLabel(SourceCodeOptions, item.primary_source_code)}</span>
        <span className="text-muted-foreground" aria-hidden>
          ·
        </span>
        <DeadlineIndicator deadline={item.submission_deadline} closed={closed && item.status !== "UPCOMING"} compact />
      </div>

      <div className="flex min-w-0 gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <TooltipProvider delayDuration={400}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Link to={Routes.opportunities.detail(item.id)} className="text-card-title line-clamp-2 text-foreground hover:text-primary hover:underline focus-visible:underline">
                  {item.title}
                </Link>
              </TooltipTrigger>
              <TooltipContent className="max-w-md">{item.title}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] text-muted-foreground">
            {item.authority && (
              <Link to={Routes.authorities.detail(item.authority.id)} className="inline-flex min-w-0 items-center gap-1 hover:text-foreground hover:underline">
                <Building2 className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">{item.authority.name}</span>
              </Link>
            )}
            {location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5 shrink-0" aria-hidden />
                {location}
              </span>
            )}
          </div>
        </div>
        {item.match && (
          <div className="flex shrink-0 flex-col items-end gap-1 text-right">
            <ScorePill score={item.match.score} label="Match" className="items-end" />
            {item.match.risk_level && <span className={cn("text-caption font-medium", RISK_TONE[item.match.risk_level])}>{getDropdownOptionLabel(RiskLevelFormOptions, item.match.risk_level)}</span>}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <Money value={item.estimated_value} className="text-sm font-semibold" caption={item.estimated_value !== null ? "excl. VAT" : undefined} />
        <CpvTagList codes={item.cpv_codes} labels={cpvLabels} />
        {item.match && <ProjectTag name={item.match.project.name} color={item.match.project.color} />}
      </div>

      <div className="border-t border-border pt-2">
        <OpportunityActions item={item} />
      </div>
    </article>
  );
};
