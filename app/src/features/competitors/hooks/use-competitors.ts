import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useOrganizationStore } from "@/stores/organization";
import { getAuthorityProfile, getSupplierProfile, getTopCompetitors } from "../services/competitors.services";
import type { CompetitorQuery } from "../interfaces/competitors.interfaces";

export const useTopCompetitors = (query: CompetitorQuery = {}, enabled = true) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["competitors", orgId, query], queryFn: () => getTopCompetitors(query), enabled: enabled && !!orgId, placeholderData: keepPreviousData, staleTime: 5 * 60_000 });
};

export const useGetSupplierProfile = (id: string | undefined) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["supplier", orgId, id], queryFn: () => getSupplierProfile(id!), enabled: !!orgId && !!id, staleTime: 5 * 60_000 });
};

export const useGetAuthorityProfile = (id: string | undefined) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["authority", orgId, id], queryFn: () => getAuthorityProfile(id!), enabled: !!orgId && !!id, staleTime: 5 * 60_000 });
};
