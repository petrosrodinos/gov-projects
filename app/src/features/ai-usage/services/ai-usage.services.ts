import axiosInstance, { apiErrorMessage } from "@/config/api/axios";
import { ApiRoutes } from "@/config/api/routes";
import {
  AiUsageScopes,
  type AiQuotaStatus,
  type AiUsageFacets,
  type AiUsageLog,
  type AiUsageLogFilters,
  type AiUsageLogPage,
  type AiUsageLogQuery,
  type AiUsageReport,
  type AiUsageScope,
  type UpdateAiLimitsDto,
} from "../interfaces/ai-usage.interfaces";

const endpoints = (scope: AiUsageScope) =>
  scope === AiUsageScopes.PLATFORM
    ? { report: ApiRoutes.admin.aiUsage, logs: ApiRoutes.admin.aiUsageLogs, log: ApiRoutes.admin.aiUsageLog, exportCsv: ApiRoutes.admin.aiUsageExport, facets: ApiRoutes.admin.aiUsageFacets }
    : { report: ApiRoutes.organizations.aiUsage, logs: ApiRoutes.organizations.aiUsageLogs, log: ApiRoutes.organizations.aiUsageLog, exportCsv: ApiRoutes.organizations.aiUsageExport, facets: ApiRoutes.organizations.aiUsageFacets };

/** Drops empty filter values so they are not sent as `?feature=`. */
const clean = <T extends object>(query: T) => Object.fromEntries(Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== ""));

export const getAiUsageReport = async (scope: AiUsageScope, days: number): Promise<AiUsageReport> => {
  try {
    return (await axiosInstance.get(endpoints(scope).report, { params: { days } })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load AI usage."));
  }
};

export const getAiUsageLogs = async (scope: AiUsageScope, query: AiUsageLogQuery): Promise<AiUsageLogPage> => {
  try {
    return (await axiosInstance.get(endpoints(scope).logs, { params: clean(query) })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load AI usage records."));
  }
};

export const getAiUsageLog = async (scope: AiUsageScope, id: string): Promise<AiUsageLog> => {
  try {
    return (await axiosInstance.get(endpoints(scope).log(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load the AI usage record."));
  }
};

export const getAiUsageFacets = async (scope: AiUsageScope): Promise<AiUsageFacets> => {
  try {
    return (await axiosInstance.get(endpoints(scope).facets)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load filter options."));
  }
};

export interface AiUsageExportFile {
  blob: Blob;
  filename: string;
  /** The server caps exports; true when more rows matched than were included. */
  truncated: boolean;
}

export const exportAiUsageLogs = async (scope: AiUsageScope, filters: AiUsageLogFilters): Promise<AiUsageExportFile> => {
  try {
    const response = await axiosInstance.get(endpoints(scope).exportCsv, { params: clean(filters), responseType: "blob" });
    const disposition = (response.headers["content-disposition"] as string | undefined) ?? "";
    const encoded = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
    return {
      blob: response.data as Blob,
      filename: encoded ? decodeURIComponent(encoded) : `ai-usage-${new Date().toISOString().slice(0, 10)}.csv`,
      truncated: response.headers["x-export-truncated"] === "true",
    };
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Export failed. Please try again."));
  }
};

export const getAiQuota = async (): Promise<AiQuotaStatus> => {
  try {
    return (await axiosInstance.get(ApiRoutes.organizations.aiUsageQuota)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load AI limits."));
  }
};

export const getAdminOrganizationAiUsage = async (organizationId: string, days: number): Promise<AiUsageReport> => {
  try {
    return (await axiosInstance.get(ApiRoutes.admin.organizationAiUsage(organizationId), { params: { days } })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load the organization's AI usage."));
  }
};

export const updateAiLimits = async ({ organizationId, data }: { organizationId: string; data: UpdateAiLimitsDto }): Promise<AiQuotaStatus> => {
  try {
    return (await axiosInstance.patch(ApiRoutes.admin.organizationAiLimits(organizationId), data)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Could not update AI limits."));
  }
};
