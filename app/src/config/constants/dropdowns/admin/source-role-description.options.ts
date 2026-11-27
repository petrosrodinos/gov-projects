import type { SourceRole } from "@/features/admin/interfaces/admin.interfaces";

export const SourceRoleDescriptionOptions: Record<SourceRole, string> = {
  discovery: "Discovers new procurement records and is synchronized on a schedule.",
  enrichment: "Enrichment source: it does not discover tenders on its own — it enriches existing opportunities by their ESIDIS system number.",
  reference: "Reference vocabulary (e.g. CPV hierarchy) refreshed periodically.",
  lookup: "Lookup-only source. Row data requires an interactive browser session, so it reports DEGRADED by design and is never scheduled.",
};

export function getSourceRoleDescription(role: SourceRole | string | undefined): string {
  return role && role in SourceRoleDescriptionOptions ? SourceRoleDescriptionOptions[role as SourceRole] : "";
}
