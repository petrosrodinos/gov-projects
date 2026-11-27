import axiosInstance, { apiErrorMessage } from "@/config/api/axios";
import { ApiRoutes } from "@/config/api/routes";
import { serializeQuery } from "@/features/historical/utils/historical-query.utils";
import type { AnalyticsAuthorityRow, AnalyticsCpvRow, AnalyticsOverview, AnalyticsQuery, AnalyticsSupplierRow, AnalyticsTrendRow } from "../interfaces/analytics.interfaces";

export const getAnalyticsOverview = async (query: AnalyticsQuery): Promise<AnalyticsOverview> => {
  try {
    return (await axiosInstance.get(ApiRoutes.analytics.overview, { params: serializeQuery(query) })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load market overview."));
  }
};

export const getAnalyticsCpv = async (query: AnalyticsQuery): Promise<AnalyticsCpvRow[]> => {
  try {
    return (await axiosInstance.get(ApiRoutes.analytics.cpv, { params: serializeQuery(query) })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load CPV statistics."));
  }
};

export const getAnalyticsAuthorities = async (query: AnalyticsQuery): Promise<AnalyticsAuthorityRow[]> => {
  try {
    return (await axiosInstance.get(ApiRoutes.analytics.authorities, { params: serializeQuery(query) })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load authority statistics."));
  }
};

export const getAnalyticsSuppliers = async (query: AnalyticsQuery): Promise<AnalyticsSupplierRow[]> => {
  try {
    return (await axiosInstance.get(ApiRoutes.analytics.suppliers, { params: serializeQuery(query) })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load supplier statistics."));
  }
};

export const getAnalyticsTrends = async (query: AnalyticsQuery): Promise<AnalyticsTrendRow[]> => {
  try {
    return (await axiosInstance.get(ApiRoutes.analytics.trends, { params: serializeQuery(query) })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load market trends."));
  }
};
