import { useQuery } from "@tanstack/react-query";
import { getAuthorityTypes, getCpv, getCpvChildren, getSources, getTechSpecs, lookupCpvs, searchAuthorities, searchCpv, searchSuppliers } from "../services/reference.services";

export const useSearchCpv = (q: string) => useQuery({ queryKey: ["cpv-search", q], queryFn: () => searchCpv(q), enabled: q.trim().length >= 2, staleTime: 5 * 60_000 });

export const useCpvChildren = (parent: string | null, enabled = true) => useQuery({ queryKey: ["cpv-children", parent], queryFn: () => getCpvChildren(parent), enabled, staleTime: 60 * 60_000 });

export const useGetCpv = (code: string | null) => useQuery({ queryKey: ["cpv", code], queryFn: () => getCpv(code!), enabled: !!code, staleTime: 60 * 60_000 });

export const useCpvLabels = (codes: string[]) =>
  useQuery({
    queryKey: ["cpv-lookup", [...codes].sort().join(",")],
    queryFn: async () => {
      const rows = await lookupCpvs(codes);
      return Object.fromEntries(rows.map((r) => [r.code, r.description_en ?? r.description_el])) as Record<string, string>;
    },
    enabled: codes.length > 0,
    staleTime: 60 * 60_000,
  });

export const useAuthorityTypes = () => useQuery({ queryKey: ["authority-types"], queryFn: getAuthorityTypes, staleTime: 60 * 60_000 });

export const useSearchAuthorities = (q: string) => useQuery({ queryKey: ["authority-search", q], queryFn: () => searchAuthorities(q), enabled: q.trim().length >= 2 });

export const useSearchSuppliers = (q: string) => useQuery({ queryKey: ["supplier-search", q], queryFn: () => searchSuppliers(q), enabled: q.trim().length >= 2 });

export const useSources = () => useQuery({ queryKey: ["sources"], queryFn: getSources, refetchInterval: 60_000 });

export const useTechSpecs = (cpv?: string, enabled = true) => useQuery({ queryKey: ["tech-specs", cpv], queryFn: () => getTechSpecs(cpv), enabled, retry: false, staleTime: 30 * 60_000 });
