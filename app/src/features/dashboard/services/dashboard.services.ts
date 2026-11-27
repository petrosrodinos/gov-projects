import axiosInstance, { apiErrorMessage } from "@/config/api/axios";
import { ApiRoutes } from "@/config/api/routes";
import type { DashboardData } from "../interfaces/dashboard.interfaces";

export const getDashboard = async (projectId?: string): Promise<DashboardData> => {
  try {
    return (await axiosInstance.get(ApiRoutes.dashboard.prefix, { params: projectId ? { project_id: projectId } : {} })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load dashboard."));
  }
};
