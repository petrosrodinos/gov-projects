import { useQuery } from "@tanstack/react-query";
import { getAllAuthorities, getAllSuppliers, getAuthorityTypes, getCpv, getCpvChildren, getSources, getSupplierStats, getTechSpecs, lookupCpvs, searchCpv } from "../services/reference.services";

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

/** Full authority list; pass `enabled=false` until the dropdown is opened. */
export const useAuthorities = (enabled = true) => useQuery({ queryKey: ["authorities-all"], queryFn: getAllAuthorities, enabled, staleTime: 30 * 60_000 });

/** Full supplier list; pass `enabled=false` until the dropdown is opened. */
export const useSuppliers = (enabled = true) => useQuery({ queryKey: ["suppliers-all"], queryFn: getAllSuppliers, enabled, staleTime: 30 * 60_000 });

export const useSupplierStats = (enabled = true) => useQuery({ queryKey: ["suppliers-stats"], queryFn: getSupplierStats, enabled, staleTime: 30 * 60_000 });

export const useSources =() => useQuery({ queryKey: ["sources"], queryFn: getSources, refetchInterval: 60_000 });

export const useTechSpecs = (cpv?: string, enabled = true) => useQuery({ queryKey: ["tech-specs", cpv], queryFn: () => getTechSpecs(cpv), enabled, retry: false, staleTime: 30 * 60_000 });
