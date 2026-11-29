import axios from "axios";
import axiosInstance, { apiErrorMessage } from "@/config/api/axios";
import { ApiRoutes } from "@/config/api/routes";
import type {
  AdminListQuery,
  AdminOrganization,
  AdminOverview,
  AdminPaginated,
  AdminSource,
  AdminUser,
  IntegrationError,
  IntegrationErrorQuery,
  NotificationStats,
  QueueStatus,
  SourceHealthCheckResult,
  SyncJobQuery,
  SyncJobWithSource,
  SystemHealth,
  TriggerBackfillDto,
  TriggerSyncDto,
  UpdateAdminUserDto,
} from "../interfaces/admin.interfaces";

/** Thrown when a manual sync is requested while another one is queued/running (HTTP 409). */
export class SyncAlreadyRunningError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SyncAlreadyRunningError";
  }
}

/**
 * The API mounts Bull Board (HTTP basic auth, no CORS headers) on the same path prefix as the queue
 * stats endpoints, so those requests can fail before reaching the JSON route. Surface that clearly.
 */
const queueErrorMessage = (error: unknown, fallback: string) => {
  if (axios.isAxiosError(error) && (!error.response || error.response.status === 401 || typeof error.response.data === "string")) {
    return "The queue endpoint is unreachable — it appears to be intercepted by Bull Board's basic-auth route on the API. Use Bull Board directly or ask an engineer to move it to a separate path.";
  }
  return apiErrorMessage(error, fallback);
};

/** Drops empty values so they are not sent as query params. */
const clean = <T extends object>(query?: T) => (query ? Object.fromEntries(Object.entries(query).filter(([, v]) => v !== undefined && v !== "" && v !== null)) : undefined);

export const getAdminOverview = async (): Promise<AdminOverview> => {
  try {
    return (await axiosInstance.get(ApiRoutes.admin.overview)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load platform overview."));
  }
};

export const getAdminOrganizations = async (query?: AdminListQuery): Promise<AdminPaginated<AdminOrganization>> => {
  try {
    return (await axiosInstance.get(ApiRoutes.admin.organizations, { params: clean(query) })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load organizations."));
  }
};

export const getAdminUsers = async (query?: AdminListQuery): Promise<AdminPaginated<AdminUser>> => {
  try {
    return (await axiosInstance.get(ApiRoutes.admin.users, { params: clean(query) })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load users."));
  }
};

export const updateAdminUser = async ({ id, data }: { id: string; data: UpdateAdminUserDto }): Promise<Pick<AdminUser, "id" | "email" | "role" | "is_active">> => {
  try {
    return (await axiosInstance.patch(ApiRoutes.admin.user(id), data)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to update user."));
  }
};

export const getAdminSources = async (): Promise<AdminSource[]> => {
  try {
    return (await axiosInstance.get(ApiRoutes.admin.sources)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load source integrations."));
  }
};

export const updateAdminSource = async ({ code, enabled }: { code: string; enabled: boolean }): Promise<AdminSource> => {
  try {
    return (await axiosInstance.patch(ApiRoutes.admin.source(code), { enabled })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to update source."));
  }
};

export const triggerSourceSync = async ({ code, job_type }: TriggerSyncDto): Promise<{ sync_job_id: string }> => {
  try {
    return (await axiosInstance.post(ApiRoutes.admin.sourceSync(code), { job_type })).data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 409) {
      throw new SyncAlreadyRunningError(apiErrorMessage(error, "A synchronization for this source is already queued or running."));
    }
    throw new Error(apiErrorMessage(error, "Failed to queue synchronization."));
  }
};

export const triggerSourceBackfill = async ({ code, ...body }: TriggerBackfillDto): Promise<{ sync_job_id: string; dateFrom: string; dateTo: string }> => {
  try {
    return (await axiosInstance.post(ApiRoutes.admin.sourceBackfill(code), body)).data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 409) {
      throw new SyncAlreadyRunningError(apiErrorMessage(error, "A synchronization for this source is already queued or running."));
    }
    throw new Error(apiErrorMessage(error, "Failed to queue backfill."));
  }
};

export const checkSourceHealth = async (code: string): Promise<SourceHealthCheckResult | null> => {
  try {
    return (await axiosInstance.post(ApiRoutes.admin.sourceHealth(code))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Health check failed."));
  }
};

export const resetSourceCircuit = async (code: string): Promise<{ success: boolean }> => {
  try {
    return (await axiosInstance.post(ApiRoutes.admin.sourceResetCircuit(code))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to reset circuit breaker."));
  }
};

export const getSyncJobs = async (query?: SyncJobQuery): Promise<AdminPaginated<SyncJobWithSource>> => {
  try {
    return (await axiosInstance.get(ApiRoutes.admin.syncJobs, { params: clean(query) })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load sync jobs."));
  }
};

export const getIntegrationErrors = async (query?: IntegrationErrorQuery): Promise<AdminPaginated<IntegrationError>> => {
  try {
    return (await axiosInstance.get(ApiRoutes.admin.integrationErrors, { params: clean(query) })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load integration errors."));
  }
};

export const getNotificationStats = async (days: number): Promise<NotificationStats> => {
  try {
    return (await axiosInstance.get(ApiRoutes.admin.notifications, { params: { days } })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load notification statistics."));
  }
};

export const getQueues = async (): Promise<QueueStatus[]> => {
  try {
    return (await axiosInstance.get(ApiRoutes.admin.queues)).data;
  } catch (error) {
    throw new Error(queueErrorMessage(error, "Failed to load queues."));
  }
};

export const retryFailedJobs = async (name: string): Promise<{ retried: number }> => {
  try {
    return (await axiosInstance.post(ApiRoutes.admin.retryFailed(name))).data;
  } catch (error) {
    throw new Error(queueErrorMessage(error, "Failed to retry failed jobs."));
  }
};

export const getSystemHealth = async (): Promise<SystemHealth> => {
  try {
    return (await axiosInstance.get(ApiRoutes.admin.systemHealth)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load system health."));
  }
};
