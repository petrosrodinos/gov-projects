import { useQuery } from "@tanstack/react-query";
import { useOrganizationStore } from "@/stores/organization";
import { getDashboard } from "../services/dashboard.services";

export const useGetDashboard = (projectId?: string) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["dashboard", orgId, projectId], queryFn: () => getDashboard(projectId), enabled: !!orgId, refetchInterval: 5 * 60_000 });
};
