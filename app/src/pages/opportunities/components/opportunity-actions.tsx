import type { FC } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bookmark, BookmarkCheck, Eye, FileText, MoreHorizontal, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Routes } from "@/routes/routes";
import { useCreateBidAnalysis, useCreateProposalForOpportunity, useUpdateOpportunityTracking } from "@/features/opportunities/hooks/use-opportunities";
import type { OpportunityListItem } from "@/features/procurement/interfaces/procurement.interfaces";
import { useCanEdit } from "@/pages/opportunities/hooks/use-can-edit";
import { isBiddable, opportunityTabUrl } from "@/pages/opportunities/utils/opportunity-display";
import { AssigneePicker } from "./assignee-picker";

/** View · Save · Assign · Bid analysis (ai) · Generate proposal (ai) — per DESIGN.MD opportunity-card footer. */
export const OpportunityActions: FC<{ item: OpportunityListItem; layout?: "card" | "row" }> = ({ item, layout = "card" }) => {
  const navigate = useNavigate();
  const canEdit = useCanEdit();
  const tracking = useUpdateOpportunityTracking();
  const bid = useCreateBidAnalysis(item.id);
  const proposal = useCreateProposalForOpportunity();
  const biddable = isBiddable(item);
  const saved = !!item.tracking?.is_saved;
  const savingFlag = tracking.isPending && tracking.variables?.is_saved !== undefined;
  const assigning = tracking.isPending && tracking.variables?.assignee_id !== undefined;

  const runBid = () => {
    bid.mutate(item.match?.project.id);
    navigate(opportunityTabUrl(item.id, "bid"));
  };
  const generate = () => proposal.mutate({ opportunity_id: item.id, project_id: item.match?.project.id, generate: true }, { onSuccess: (p) => navigate(Routes.proposals.detail(p.id)) });

  const aiDisabledReason = !canEdit ? "Viewers have read-only access" : !biddable ? "Only active opportunities with an open deadline can be analysed for bidding" : null;

  const aiButton = (label: string, onClick: () => void, loading: boolean, icon: React.ReactNode, extraClass?: string) => {
    const btn = (
      <Button type="button" variant="ai" size="sm" onClick={onClick} loading={loading} disabled={!!aiDisabledReason} className={extraClass}>
        {!loading && icon}
        {label}
      </Button>
    );
    if (!aiDisabledReason) return btn;
    return (
      <TooltipProvider delayDuration={200}>
        <Tooltip>
          <TooltipTrigger asChild>
            <span tabIndex={0} className={extraClass}>
              {btn}
            </span>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">{aiDisabledReason}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Button asChild variant="ghost" size="sm" className="h-8 px-2">
        <Link to={Routes.opportunities.detail(item.id)} aria-label={`View ${item.title}`}>
          <Eye /> <span className={layout === "row" ? "sr-only" : undefined}>View</span>
        </Link>
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-8 px-2"
        disabled={!canEdit}
        loading={savingFlag}
        aria-pressed={saved}
        aria-label={saved ? "Remove from saved" : "Save opportunity"}
        onClick={() => tracking.mutate({ id: item.id, is_saved: !saved })}
      >
        {!savingFlag && (saved ? <BookmarkCheck className="text-primary" /> : <Bookmark />)}
        <span className={layout === "row" ? "sr-only" : "hidden sm:inline"}>{saved ? "Saved" : "Save"}</span>
      </Button>
      <AssigneePicker value={item.tracking?.assignee} disabled={!canEdit} loading={assigning} onChange={(userId) => tracking.mutate({ id: item.id, assignee_id: userId })} />
      {layout === "card" && biddable && (
        <div className="ml-auto flex items-center gap-1.5">
          {aiButton("Bid analysis", runBid, bid.isPending, <Sparkles />)}
          {aiButton("Generate proposal", generate, proposal.isPending, <FileText />, "hidden sm:inline-flex")}
          {!aiDisabledReason && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="ghost" size="icon" className="size-8 sm:hidden" aria-label="More actions">
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={generate} disabled={proposal.isPending} className="text-ai">
                  <FileText className="size-4" /> Generate proposal
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      )}
    </div>
  );
};
