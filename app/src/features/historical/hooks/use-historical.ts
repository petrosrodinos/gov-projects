import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useOrganizationStore } from "@/stores/organization";
import { getHistoricalAward, getHistoricalAwards, getHistoricalContract, getHistoricalContracts, getHistoricalPayments, getHistoricalStats } from "../services/historical.services";
import type { HistoricalQuery, HistoricalStatsQuery } from "../interfaces/historical.interfaces";

export const useGetHistoricalContracts = (query: HistoricalQuery, enabled = true) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["historical-contracts", orgId, query], queryFn: () => getHistoricalContracts(query), enabled: !!orgId && enabled, placeholderData: keepPreviousData });
};

export const useGetHistoricalAwards = (query: HistoricalQuery, enabled = true) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["historical-awards", orgId, query], queryFn: () => getHistoricalAwards(query), enabled: !!orgId && enabled, placeholderData: keepPreviousData });
};

export const useGetHistoricalPayments = (query: HistoricalQuery, enabled = true) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["historical-payments", orgId, query], queryFn: () => getHistoricalPayments(query), enabled: !!orgId && enabled, placeholderData: keepPreviousData });
};

export const useGetHistoricalContract = (id: string | undefined) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["historical-contract", orgId, id], queryFn: () => getHistoricalContract(id!), enabled: !!orgId && !!id });
};

export const useGetHistoricalAward = (id: string | undefined) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["historical-award", orgId, id], queryFn: () => getHistoricalAward(id!), enabled: !!orgId && !!id });
};

export const useGetHistoricalStats = (query: HistoricalStatsQuery) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["historical-stats", orgId, query], queryFn: () => getHistoricalStats(query), enabled: !!orgId, placeholderData: keepPreviousData, staleTime: 5 * 60_000 });
};
