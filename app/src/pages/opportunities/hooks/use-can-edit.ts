import { useOrganizationStore } from "@/stores/organization";
import { hasOrgRole } from "@/features/organizations/interfaces/organizations.interfaces";

/** Viewers are read-only: members and above may modify opportunities. */
export const useCanEdit = () => hasOrgRole(useOrganizationStore((s) => s.role), "MEMBER");
