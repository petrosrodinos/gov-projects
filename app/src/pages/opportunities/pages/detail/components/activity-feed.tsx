import type { FC } from "react";
import { Activity } from "lucide-react";
import { SectionCard } from "@/components/ui/section-card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTime, formatMoney, formatRelative } from "@/lib/format";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { OpportunityActivityActionOptions } from "@/config/constants/dropdowns/procurement/opportunity-collaboration.options";
import { BidDecisionFormOptions, WorkflowStatusFormOptions } from "@/config/constants/dropdowns/procurement/workflow-form.options";
import { useGetOpportunityActivity } from "@/features/opportunities/hooks/use-opportunities";
import type { ActivityEntry } from "@/features/opportunities/interfaces/opportunities.interfaces";

/** Readable detail for known audit actions; unknown metadata is not rendered. */
const detail = (e: ActivityEntry): string | null => {
  const m = e.metadata ?? {};
  switch (e.action) {
    case "opportunity.status_changed":
      return `${getDropdownOptionLabel(WorkflowStatusFormOptions, m.from as string)} → ${getDropdownOptionLabel(WorkflowStatusFormOptions, m.to as string)}`;
    case "opportunity.bid_decision":
      return `${getDropdownOptionLabel(BidDecisionFormOptions, m.decision as string)}${m.note ? ` — ${m.note}` : ""}`;
    case "opportunity.saved":
      return m.saved ? "Saved" : "Removed from saved";
    case "opportunity.assigned":
      return m.to ? "Assigned to a team member" : "Unassigned";
    case "ai.bid_analysis":
      return `${getDropdownOptionLabel(BidDecisionFormOptions, m.decision as string)} · score ${m.score}`;
    case "ai.price_recommendation":
      return m.recommended ? `Recommended ${formatMoney(m.recommended as number)} from ${m.comparables} comparables` : `Insufficient data (${m.comparables} comparables)`;
    case "pricing.override":
      return m.price ? `Your price ${formatMoney(m.price as number)}${m.reason ? ` — ${m.reason}` : ""}` : "Override cleared";
    default:
      return null;
  }
};

export const ActivityFeed: FC<{ opportunityId: string }> = ({ opportunityId }) => {
  const { data, isPending } = useGetOpportunityActivity(opportunityId);
  return (
    <SectionCard title="Activity" description="Audit trail of your organization's actions on this opportunity">
      {isPending ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </div>
      ) : !data?.length ? (
        <p className="text-[13px] text-muted-foreground">No activity yet.</p>
      ) : (
        <ol className="relative space-y-3 border-l border-border pl-4">
          {data.map((e) => {
            const d = detail(e);
            return (
              <li key={e.id} className="relative text-[13px]">
                <span className="absolute -left-[21px] top-1 flex size-2.5 items-center justify-center rounded-full border border-border bg-card" aria-hidden>
                  <Activity className="size-1.5 text-muted-foreground" />
                </span>
                <p>
                  <span className="font-medium">{e.user?.full_name ?? e.user?.email ?? "System"}</span> <span className="text-body">{getDropdownOptionLabel(OpportunityActivityActionOptions, e.action)}</span>
                </p>
                {d && <p className="text-caption text-muted-foreground">{d}</p>}
                <time className="text-caption text-muted-foreground" dateTime={e.created_at} title={formatDateTime(e.created_at) ?? undefined}>
                  {formatRelative(e.created_at)}
                </time>
              </li>
            );
          })}
        </ol>
      )}
    </SectionCard>
  );
};
