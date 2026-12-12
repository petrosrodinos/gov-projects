import type { FC } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bookmark, BookmarkCheck, Check, Eye, FileText, MoreHorizontal, Sparkles, UserPlus, UserX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SaveButton } from "@/components/ui/save-button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useGetMembers } from "@/features/organizations/hooks/use-organizations";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Routes } from "@/routes/routes";
import { useCreateBidAnalysis, useCreateProposalForOpportunity, useUpdateOpportunityTracking } from "@/features/opportunities/hooks/use-opportunities";
import type { OpportunityListItem } from "@/features/procurement/interfaces/procurement.interfaces";
import { useCanEdit } from "@/pages/opportunities/hooks/use-can-edit";
import { isBiddable, opportunityTabUrl } from "@/pages/opportunities/utils/opportunity-display";
import { AssigneeAvatar, AssigneePicker } from "./assignee-picker";

/** View · Save · Assign · Bid analysis (ai) · Generate proposal (ai) — per DESIGN.MD opportunity-card footer. */
export const OpportunityActions: FC<{ item: OpportunityListItem; layout?: "card" | "row" }> = ({ item, layout = "card" }) => {
  const navigate = useNavigate();
  const canEdit = useCanEdit();
  const tracking = useUpdateOpportunityTracking();
  const bid = useCreateBidAnalysis(item.id);
  const proposal = useCreateProposalForOpportunity();
  const { data: members, isPending: membersPending } = useGetMembers();
  const assignee = item.tracking?.assignee;
  const biddable = isBiddable(item);
  const saved = !!item.tracking?.is_saved;
  const savingFlag = tracking.isPending && tracking.variables?.is_saved !== undefined;
  const assigning = tracking.isPending && tracking.variables?.assignee_id !== undefined;

  const runBid = () => {
    bid.mutate({ projectId: item.match?.project.id });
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

  if (layout === "row") {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="icon" className="size-8" loading={savingFlag || assigning} aria-label={`Actions for ${item.title}`}>
            {!(savingFlag || assigning) && <MoreHorizontal />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem asChild>
            <Link to={Routes.opportunities.detail(item.id)}>
              <Eye className="size-4" /> View
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem disabled={!canEdit} onSelect={() => tracking.mutate({ id: item.id, is_saved: !saved })}>
            {saved ? <BookmarkCheck className="size-4 text-primary" /> : <Bookmark className="size-4" />}
            {saved ? "Remove from saved" : "Save"}
          </DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger disabled={!canEdit}>
              <UserPlus className="size-4" /> {assignee ? `Assigned: ${assignee.full_name ?? assignee.email}` : "Assign"}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="max-h-64 w-60 overflow-y-auto">
              {(members ?? []).map((m) => (
                <DropdownMenuItem key={m.user_id} onSelect={() => tracking.mutate({ id: item.id, assignee_id: m.user_id })}>
                  <AssigneeAvatar user={{ id: m.user_id, full_name: m.full_name, email: m.email }} />
                  <span className="min-w-0 flex-1 truncate">{m.full_name ?? m.email}</span>
                  {assignee?.id === m.user_id && <Check className="size-4" />}
                </DropdownMenuItem>
              ))}
              {!members?.length && <div className="px-2 py-1.5 text-caption text-muted-foreground">{membersPending ? "Loading…" : "No members found."}</div>}
              {assignee && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => tracking.mutate({ id: item.id, assignee_id: null })}>
                    <UserX className="size-4" /> Unassign
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Button asChild variant="ghost" size="sm" className="h-8 px-2">
        <Link to={Routes.opportunities.detail(item.id)} aria-label={`View ${item.title}`}>
          <Eye /> View
        </Link>
      </Button>
      <SaveButton itemLabel="opportunity" saved={saved} disabled={!canEdit} loading={savingFlag} onToggle={() => tracking.mutate({ id: item.id, is_saved: !saved })} />
      <AssigneePicker value={item.tracking?.assignee} disabled={!canEdit} loading={assigning} onChange={(userId) => tracking.mutate({ id: item.id, assignee_id: userId })} />
      {biddable && (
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
