import axiosInstance, { apiErrorMessage } from "@/config/api/axios";
import { ApiRoutes } from "@/config/api/routes";
import type { Paginated } from "@/features/procurement/interfaces/procurement.interfaces";
import type { AuditLog, AuditLogQuery } from "../interfaces/audit.interfaces";

export const getAuditLogs = async (query: AuditLogQuery): Promise<Paginated<AuditLog>> => {
  try {
    return (await axiosInstance.get(ApiRoutes.auditLogs.prefix, { params: query })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load the audit log."));
  }
};
