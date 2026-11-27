import axiosInstance, { apiErrorMessage } from "@/config/api/axios";
import { ApiRoutes } from "@/config/api/routes";
import type { CreateSavedSearchDto, SavedSearch, SavedSearchRunResult, UpdateSavedSearchDto } from "../interfaces/saved-searches.interfaces";

export const getSavedSearches = async (projectId?: string): Promise<SavedSearch[]> => {
  try {
    return (await axiosInstance.get(ApiRoutes.savedSearches.prefix, { params: projectId ? { project_id: projectId } : {} })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load saved searches."));
  }
};

export const createSavedSearch = async (data: CreateSavedSearchDto): Promise<SavedSearch> => {
  try {
    return (await axiosInstance.post(ApiRoutes.savedSearches.prefix, data)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to save search."));
  }
};

export const updateSavedSearch = async ({ id, ...data }: UpdateSavedSearchDto & { id: string }): Promise<SavedSearch> => {
  try {
    return (await axiosInstance.patch(ApiRoutes.savedSearches.detail(id), data)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to update saved search."));
  }
};

export const deleteSavedSearch = async (id: string) => {
  try {
    return (await axiosInstance.delete(ApiRoutes.savedSearches.detail(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to delete saved search."));
  }
};

export const runSavedSearch = async ({ id, page = 1, limit = 25 }: { id: string; page?: number; limit?: number }): Promise<SavedSearchRunResult> => {
  try {
    return (await axiosInstance.post(ApiRoutes.savedSearches.run(id), {}, { params: { page, limit } })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to run saved search."));
  }
};
