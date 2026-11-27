import { CommentKinds, type CommentKind } from "@/features/opportunities/interfaces/opportunities.interfaces";

export const CommentKindFormOptions: { id: CommentKind; label: string; description: string }[] = [
  { id: CommentKinds.COMMENT, label: "Comment", description: "Visible to the team in the discussion thread" },
  { id: CommentKinds.NOTE, label: "Internal note", description: "Pinned working note for this opportunity" },
];

/** Audit actions shown in the opportunity activity feed (api audit.service AuditActions). */
export const OpportunityActivityActionOptions: { id: string; label: string }[] = [
  { id: "opportunity.status_changed", label: "changed the workflow status" },
  { id: "opportunity.assigned", label: "changed the assignee" },
  { id: "opportunity.saved", label: "updated the saved flag" },
  { id: "opportunity.bid_decision", label: "recorded a bid decision" },
  { id: "ai.bid_analysis", label: "ran an AI bid analysis" },
  { id: "ai.price_recommendation", label: "requested a price recommendation" },
  { id: "pricing.override", label: "set a price override" },
  { id: "proposal.created", label: "created a proposal" },
  { id: "proposal.version_saved", label: "saved a proposal version" },
  { id: "proposal.status_changed", label: "changed a proposal status" },
];
