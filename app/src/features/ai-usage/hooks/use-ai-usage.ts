import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { useOrganizationStore } from "@/stores/organization";
import {
  exportAiUsageLogs,
  getAdminOrganizationAiUsage,
  getAiQuota,
  getAiUsageFacets,
  getAiUsageLog,
  getAiUsageLogs,
  getAiUsageReport,
  updateAiLimits,
} from "../services/ai-usage.services";
import { AiUsageScopes, type AiUsageLogFilters, type AiUsageLogQuery, type AiUsageScope } from "../interfaces/ai-usage.interfaces";

export const AiUsageQueryKeys = {
  report: "ai-usage-report",
  logs: "ai-usage-logs",
  log: "ai-usage-log",
  facets: "ai-usage-facets",
  quota: "ai-usage-quota",
  organizationReport: "ai-usage-organization-report",
  adminOrganizations: "admin-organizations",
} as const;

/** Organization-scoped queries are keyed by the active organization; platform ones are not. */
const useScopeKey = (scope: AiUsageScope) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return { key: scope === AiUsageScopes.ORGANIZATION ? `${scope}:${orgId}` : scope, ready: scope === AiUsageScopes.PLATFORM || !!orgId };
};

export const useGetAiUsageReport = (scope: AiUsageScope, days: number, enabled = true) => {
  const { key, ready } = useScopeKey(scope);
  return useQuery({ queryKey: [AiUsageQueryKeys.report, key, days], queryFn: () => getAiUsageReport(scope, days), enabled: enabled && ready, placeholderData: keepPreviousData });
};

export const useGetAiUsageLogs = (scope: AiUsageScope, query: AiUsageLogQuery, enabled = true) => {
  const { key, ready } = useScopeKey(scope);
  return useQuery({ queryKey: [AiUsageQueryKeys.logs, key, query], queryFn: () => getAiUsageLogs(scope, query), enabled: enabled && ready, placeholderData: keepPreviousData });
};

export const useGetAiUsageLog = (scope: AiUsageScope, id: string | null) => {
  const { key, ready } = useScopeKey(scope);
  return useQuery({ queryKey: [AiUsageQueryKeys.log, key, id], queryFn: () => getAiUsageLog(scope, id!), enabled: ready && !!id });
};

export const useGetAiUsageFacets = (scope: AiUsageScope, enabled = true) => {
  const { key, ready } = useScopeKey(scope);
  return useQuery({ queryKey: [AiUsageQueryKeys.facets, key], queryFn: () => getAiUsageFacets(scope), enabled: enabled && ready, staleTime: 5 * 60_000 });
};

/** Month-to-date usage against the active organization's limits (readable by every member). */
export const useGetAiQuota = (enabled = true) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: [AiUsageQueryKeys.quota, orgId], queryFn: getAiQuota, enabled: enabled && !!orgId, refetchInterval: 5 * 60_000 });
};

export const useGetAdminOrganizationAiUsage = (organizationId: string | null, days: number) =>
  useQuery({ queryKey: [AiUsageQueryKeys.organizationReport, organizationId, days], queryFn: () => getAdminOrganizationAiUsage(organizationId!, days), enabled: !!organizationId });

export const useExportAiUsageLogs = (scope: AiUsageScope) =>
  useMutation({
    mutationFn: (filters: AiUsageLogFilters) => exportAiUsageLogs(scope, filters),
    onSuccess: ({ blob, filename, truncated }) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast({
        title: "Export ready",
        description: truncated ? `${filename} — limited to the newest 50,000 records. Narrow the filters to export the rest.` : filename,
        duration: truncated ? 6000 : 2500,
      });
    },
    onError: (error: Error) => toast({ title: "Export failed", description: error.message, variant: "error" }),
  });

export const useUpdateAiLimits = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateAiLimits,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [AiUsageQueryKeys.organizationReport] });
      queryClient.invalidateQueries({ queryKey: [AiUsageQueryKeys.adminOrganizations] });
      queryClient.invalidateQueries({ queryKey: [AiUsageQueryKeys.quota] });
      toast({ title: "AI limits saved", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not save AI limits", description: error.message, variant: "error" }),
  });
};
