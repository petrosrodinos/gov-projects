/** Audit log vocabulary. Mirrors api modules/audit/audit.service.ts (AuditActions). */
export const AuditActionOptions: { id: string; label: string }[] = [
  { id: "auth.login", label: "Signed in" },
  { id: "auth.register", label: "Registered" },
  { id: "organization.created", label: "Organization created" },
  { id: "organization.updated", label: "Organization profile updated" },
  { id: "organization.member_invited", label: "Member invited" },
  { id: "organization.member_joined", label: "Member joined" },
  { id: "organization.member_role_changed", label: "Member role changed" },
  { id: "organization.member_removed", label: "Member removed" },
  { id: "project.created", label: "Project created" },
  { id: "project.updated", label: "Project updated" },
  { id: "project.deleted", label: "Project deleted" },
  { id: "project.filter_changed", label: "Project criteria changed" },
  { id: "opportunity.status_changed", label: "Opportunity status changed" },
  { id: "opportunity.assigned", label: "Opportunity assigned" },
  { id: "saved_item.added", label: "Item saved" },
  { id: "saved_item.removed", label: "Item removed from saved" },
  { id: "opportunity.bid_decision", label: "Bid decision recorded" },
  { id: "ai.bid_analysis", label: "AI bid analysis generated" },
  { id: "ai.price_recommendation", label: "AI price recommendation generated" },
  { id: "pricing.override", label: "Price recommendation overridden" },
  { id: "proposal.created", label: "Proposal created" },
  { id: "proposal.version_saved", label: "Proposal version saved" },
  { id: "proposal.status_changed", label: "Proposal status changed" },
  { id: "mcp.enterprise_sign_in", label: "AI assistant signed in via identity provider" },
  { id: "mcp.trusted_issuer_updated", label: "AI assistant identity provider set" },
  { id: "mcp.trusted_issuer_removed", label: "AI assistant identity provider removed" },
  { id: "admin.sync_triggered", label: "Source sync triggered" },
  { id: "admin.source_updated", label: "Source updated" },
];

/** Prefix filter (API matches `action` with startsWith). */
export const AuditActionFilterOptions: { id: string; label: string }[] = [
  { id: "all", label: "All actions" },
  { id: "auth.", label: "Authentication" },
  { id: "organization.", label: "Organization & members" },
  { id: "project.", label: "Projects" },
  { id: "opportunity.", label: "Opportunities" },
  { id: "ai.", label: "AI analyses" },
  { id: "pricing.", label: "Pricing" },
  { id: "proposal.", label: "Proposals" },
  { id: "mcp.", label: "AI assistants" },
];

export const AuditEntityTypeOptions: { id: string; label: string }[] = [
  { id: "organization", label: "Organization" },
  { id: "membership", label: "Membership" },
  { id: "invitation", label: "Invitation" },
  { id: "project", label: "Project" },
  { id: "project_filter", label: "Project filter" },
  { id: "opportunity", label: "Opportunity" },
  { id: "proposal", label: "Proposal" },
  { id: "price_analysis", label: "Price analysis" },
  { id: "bid_analysis", label: "Bid analysis" },
  { id: "user", label: "User" },
  { id: "source", label: "Source" },
  { id: "mcp_client", label: "AI assistant" },
  { id: "mcp_trusted_issuer", label: "AI assistant identity provider" },
];

export const getAuditActionLabel = (action: string) => AuditActionOptions.find((o) => o.id === action)?.label ?? action;
