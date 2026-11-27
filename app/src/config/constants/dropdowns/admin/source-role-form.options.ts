import { SourceRoles, type SourceRole } from "@/features/admin/interfaces/admin.interfaces";

export const SourceRoleFormOptions: { id: SourceRole; label: string }[] = [
  { id: SourceRoles.DISCOVERY, label: "Discovery source" },
  { id: SourceRoles.ENRICHMENT, label: "Enrichment source" },
  { id: SourceRoles.REFERENCE, label: "Reference data" },
  { id: SourceRoles.LOOKUP, label: "Lookup only" },
];

export function getSourceRoleLabel(role: SourceRole | string): string {
  return SourceRoleFormOptions.find((o) => o.id === role)?.label ?? role;
}
