import axiosInstance, { apiErrorMessage } from "@/config/api/axios";
import { ApiRoutes } from "@/config/api/routes";
import type { AuthorityProfile, CompetitorQuery, SupplierProfile, TopCompetitorsResult } from "../interfaces/competitors.interfaces";

export const getTopCompetitors = async (query: CompetitorQuery = {}): Promise<TopCompetitorsResult> => {
  try {
    const params = Object.fromEntries(Object.entries(query).filter(([, v]) => v !== undefined && v !== "" && !(Array.isArray(v) && !v.length)).map(([k, v]) => [k, Array.isArray(v) ? v.join(",") : v]));
    return (await axiosInstance.get(ApiRoutes.competitors.prefix, { params })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load competitors."));
  }
};

export const getSupplierProfile = async (id: string): Promise<SupplierProfile> => {
  try {
    return (await axiosInstance.get(ApiRoutes.suppliers.detail(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load supplier profile."));
  }
};

export const getAuthorityProfile = async (id: string): Promise<AuthorityProfile> => {
  try {
    return (await axiosInstance.get(ApiRoutes.authorities.detail(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load authority profile."));
  }
};
