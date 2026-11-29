import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useOrganizationStore } from "@/stores/organization";
import {
  getAnalyticsAuthorities,
  getAnalyticsCpv,
  getAnalyticsOverview,
  getAnalyticsSuppliers,
  getAnalyticsTrends,
  getNetworkEcosystems,
  getNetworkFlow,
  getNetworkInsights,
  getNetworkNode,
  getNetworkRelationships,
} from "../services/analytics.services";
import type { AnalyticsQuery, NetworkEgoQuery, NetworkQuery } from "../interfaces/analytics.interfaces";

const STALE = 5 * 60_000;

export const useNetworkFlow = (query: NetworkQuery, enabled = true) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["network-flow", orgId, query], queryFn: () => getNetworkFlow(query), enabled: !!orgId && enabled, placeholderData: keepPreviousData, staleTime: STALE });
};

export const useNetworkRelationships = (query: NetworkEgoQuery, enabled = true) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["network-relationships", orgId, query], queryFn: () => getNetworkRelationships(query), enabled: !!orgId && enabled, placeholderData: keepPreviousData, staleTime: STALE });
};

export const useNetworkEcosystems = (query: NetworkQuery, enabled = true) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["network-ecosystems", orgId, query], queryFn: () => getNetworkEcosystems(query), enabled: !!orgId && enabled, placeholderData: keepPreviousData, staleTime: STALE });
};

export const useNetworkInsights = (query: NetworkQuery) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["network-insights", orgId, query], queryFn: () => getNetworkInsights(query), enabled: !!orgId, placeholderData: keepPreviousData, staleTime: STALE });
};

export const useNetworkNode = (id: string | null, query: NetworkQuery) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["network-node", orgId, id, query], queryFn: () => getNetworkNode(id!, query), enabled: !!orgId && !!id, staleTime: STALE });
};

export const useAnalyticsOverview = (query: AnalyticsQuery) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["analytics-overview", orgId, query], queryFn: () => getAnalyticsOverview(query), enabled: !!orgId, placeholderData: keepPreviousData, staleTime: STALE });
};

export const useAnalyticsCpv = (query: AnalyticsQuery) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["analytics-cpv", orgId, query], queryFn: () => getAnalyticsCpv(query), enabled: !!orgId, placeholderData: keepPreviousData, staleTime: STALE });
};

export const useAnalyticsAuthorities = (query: AnalyticsQuery) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["analytics-authorities", orgId, query], queryFn: () => getAnalyticsAuthorities(query), enabled: !!orgId, placeholderData: keepPreviousData, staleTime: STALE });
};

export const useAnalyticsSuppliers = (query: AnalyticsQuery) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["analytics-suppliers", orgId, query], queryFn: () => getAnalyticsSuppliers(query), enabled: !!orgId, placeholderData: keepPreviousData, staleTime: STALE });
};

export const useAnalyticsTrends = (query: AnalyticsQuery) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["analytics-trends", orgId, query], queryFn: () => getAnalyticsTrends(query), enabled: !!orgId, placeholderData: keepPreviousData, staleTime: STALE });
};
