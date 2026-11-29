import axiosInstance, { apiErrorMessage } from "@/config/api/axios";
import { ApiRoutes } from "@/config/api/routes";
import { serializeQuery } from "@/features/historical/utils/historical-query.utils";
import type {
  AnalyticsAuthorityRow,
  AnalyticsCpvRow,
  AnalyticsOverview,
  AnalyticsQuery,
  AnalyticsSupplierRow,
  AnalyticsTrendRow,
  NetworkEcosystems,
  NetworkEgoQuery,
  NetworkFlow,
  NetworkInsights,
  NetworkNodeDetail,
  NetworkQuery,
  NetworkRelationships,
} from "../interfaces/analytics.interfaces";

export const getNetworkFlow = async (query: NetworkQuery): Promise<NetworkFlow> => {
  try {
    return (await axiosInstance.get(ApiRoutes.analytics.network.flow, { params: serializeQuery(query) })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load the money flow."));
  }
};

export const getNetworkRelationships = async (query: NetworkEgoQuery): Promise<NetworkRelationships> => {
  try {
    return (await axiosInstance.get(ApiRoutes.analytics.network.relationships, { params: serializeQuery(query) })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load relationships."));
  }
};

export const getNetworkEcosystems = async (query: NetworkQuery): Promise<NetworkEcosystems> => {
  try {
    return (await axiosInstance.get(ApiRoutes.analytics.network.ecosystems, { params: serializeQuery(query) })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load ecosystems."));
  }
};

export const getNetworkInsights = async (query: NetworkQuery): Promise<NetworkInsights> => {
  try {
    return (await axiosInstance.get(ApiRoutes.analytics.network.insights, { params: serializeQuery(query) })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load network insights."));
  }
};

export const getNetworkNode = async (id: string, query: NetworkQuery): Promise<NetworkNodeDetail> => {
  try {
    return (await axiosInstance.get(ApiRoutes.analytics.network.node, { params: serializeQuery({ ...query, id }) })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load buyer or supplier details."));
  }
};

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
