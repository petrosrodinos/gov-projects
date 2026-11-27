import axiosInstance, { apiErrorMessage } from "@/config/api/axios";
import { ApiRoutes } from "@/config/api/routes";
import type { Paginated } from "@/features/procurement/interfaces/procurement.interfaces";
import { serializeQuery } from "../utils/historical-query.utils";
import type { AwardDetail, AwardListItem, ContractDetail, ContractListItem, HistoricalQuery, HistoricalStats, HistoricalStatsQuery, PaymentListItem } from "../interfaces/historical.interfaces";

export const getHistoricalContracts = async (query: HistoricalQuery): Promise<Paginated<ContractListItem>> => {
  try {
    return (await axiosInstance.get(ApiRoutes.historical.contracts, { params: serializeQuery(query) })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load contracts."));
  }
};

export const getHistoricalAwards = async (query: HistoricalQuery): Promise<Paginated<AwardListItem>> => {
  try {
    return (await axiosInstance.get(ApiRoutes.historical.awards, { params: serializeQuery(query) })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load awards."));
  }
};

export const getHistoricalPayments = async (query: HistoricalQuery): Promise<Paginated<PaymentListItem>> => {
  try {
    return (await axiosInstance.get(ApiRoutes.historical.payments, { params: serializeQuery(query) })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load payments."));
  }
};

export const getHistoricalContract = async (id: string): Promise<ContractDetail> => {
  try {
    return (await axiosInstance.get(ApiRoutes.historical.contract(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Contract not found."));
  }
};

export const getHistoricalAward = async (id: string): Promise<AwardDetail> => {
  try {
    return (await axiosInstance.get(ApiRoutes.historical.award(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Award not found."));
  }
};

export const getHistoricalStats = async (query: HistoricalStatsQuery): Promise<HistoricalStats> => {
  try {
    // Pagination/sort params are not part of the stats query.
    const params = serializeQuery({ ...query, page: undefined, limit: undefined, order_by: undefined, order_direction: undefined });
    return (await axiosInstance.get(ApiRoutes.historical.stats, { params })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to compute historical statistics."));
  }
};
