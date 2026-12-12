import axiosInstance, { apiErrorMessage } from "@/config/api/axios";
import { ApiRoutes } from "@/config/api/routes";
import type { AiSearchResponse, GlobalSearchResults } from "../interfaces/search.interfaces";
import type { Language } from "@/features/user/interfaces/user.interface";

export const globalSearch = async (q: string): Promise<GlobalSearchResults> => {
  try {
    return (await axiosInstance.get(ApiRoutes.search.global, { params: { q } })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Search failed."));
  }
};

export const aiSearch = async (data: { query: string; page?: number; language: Language }): Promise<AiSearchResponse> => {
  try {
    return (await axiosInstance.post(ApiRoutes.search.ai, data)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "AI search failed."));
  }
};
