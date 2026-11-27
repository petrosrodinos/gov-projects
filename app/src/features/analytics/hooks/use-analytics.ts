import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useOrganizationStore } from "@/stores/organization";
import { getAnalyticsAuthorities, getAnalyticsCpv, getAnalyticsOverview, getAnalyticsSuppliers, getAnalyticsTrends } from "../services/analytics.services";
import type { AnalyticsQuery } from "../interfaces/analytics.interfaces";

const STALE = 5 * 60_000;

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
