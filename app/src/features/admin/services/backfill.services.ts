import axiosInstance, { apiErrorMessage } from "@/config/api/axios";
import { ApiRoutes } from "@/config/api/routes";
import type { AdminPaginated } from "../interfaces/admin.interfaces";
import type { BackfillAction, BackfillConfigDto, BackfillCoverage, BackfillDay, BackfillDaysQuery, BackfillMonthly, BackfillRun, BackfillRunDetail } from "../interfaces/backfill.interfaces";

const clean = <T extends object>(query?: T) => (query ? Object.fromEntries(Object.entries(query).filter(([, v]) => v !== undefined && v !== "" && v !== null)) : undefined);

export const getBackfills = async (page = 1, limit = 20): Promise<AdminPaginated<BackfillRun>> => {
  try {
    return (await axiosInstance.get(ApiRoutes.admin.backfills, { params: { page, limit } })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load backfills."));
  }
};

export const getBackfill = async (id: string): Promise<BackfillRunDetail> => {
  try {
    return (await axiosInstance.get(ApiRoutes.admin.backfill(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load backfill."));
  }
};

export const getBackfillDays = async (id: string, query: BackfillDaysQuery): Promise<AdminPaginated<BackfillDay>> => {
  try {
    return (await axiosInstance.get(ApiRoutes.admin.backfillDays(id), { params: clean(query) })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load processed days."));
  }
};

export const getBackfillCoverage = async (): Promise<BackfillCoverage> => {
  try {
    return (await axiosInstance.get(ApiRoutes.admin.backfillCoverage)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load data coverage."));
  }
};

export const getBackfillMonthly = async (dataset: string, months = 24): Promise<BackfillMonthly> => {
  try {
    return (await axiosInstance.get(ApiRoutes.admin.backfillCoverageMonthly, { params: { dataset, months } })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load monthly coverage."));
  }
};

export const createBackfill = async (dto: BackfillConfigDto): Promise<BackfillRun> => {
  try {
    return (await axiosInstance.post(ApiRoutes.admin.backfills, dto)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to create backfill."));
  }
};

export const updateBackfill = async ({ id, data }: { id: string; data: Partial<BackfillConfigDto> }): Promise<BackfillRunDetail> => {
  try {
    return (await axiosInstance.patch(ApiRoutes.admin.backfill(id), data)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to update backfill."));
  }
};

export const runBackfillAction = async ({ id, action, dataset }: { id: string; action: BackfillAction; dataset?: string }): Promise<BackfillRunDetail> => {
  try {
    return (await axiosInstance.post(ApiRoutes.admin.backfillAction(id, action), action === "retry-failed" ? { dataset } : {})).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "The backfill action failed."));
  }
};

export const deleteBackfill = async (id: string): Promise<void> => {
  try {
    await axiosInstance.delete(ApiRoutes.admin.backfill(id));
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to delete backfill."));
  }
};
