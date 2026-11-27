import { create } from "zustand";
import { devtools, persist } from "zustand/middleware";
import type { OrgRole } from "@/features/organizations/interfaces/organizations.interfaces";

interface OrganizationStore {
  organizationId: string | null;
  organizationName: string | null;
  role: OrgRole | null;
  setOrganization(org: { id: string; name: string; role: OrgRole } | null): void;
}

const STORE_KEY = "organization";

/** Active organization (multi-tenant context). Sent as X-Organization-Id on every request. */
export const useOrganizationStore = create<OrganizationStore>()(
  devtools(
    persist(
      (set) => ({
        organizationId: null,
        organizationName: null,
        role: null,
        setOrganization: (org) => set({ organizationId: org?.id ?? null, organizationName: org?.name ?? null, role: org?.role ?? null }),
      }),
      { name: STORE_KEY, partialize: (s) => ({ organizationId: s.organizationId, organizationName: s.organizationName, role: s.role }) },
    ),
  ),
);

export const getOrganizationStoreState = () => useOrganizationStore.getState();
