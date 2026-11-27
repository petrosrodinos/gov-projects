import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useOrganizationStore } from "@/stores/organization";
import { getAuditLogs } from "../services/audit.services";
import type { AuditLogQuery } from "../interfaces/audit.interfaces";

export const useGetAuditLogs = (query: AuditLogQuery, enabled = true) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["audit-logs", orgId, query], queryFn: () => getAuditLogs(query), enabled: enabled && !!orgId, placeholderData: keepPreviousData });
};
