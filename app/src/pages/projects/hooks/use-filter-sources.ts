import { useMemo } from "react";
import { useAuthorityTypes, useCpvLabels } from "@/features/reference/hooks/use-reference";
import { getCpvChildren, searchCpv } from "@/features/reference/services/reference.services";
import type { FilterBuilderDataSources } from "@/components/ui/filter-builder";

const loadCpvChildren = (parent: string | null) => getCpvChildren(parent);
const searchCpvCodes = (q: string) => searchCpv(q);

/** Data loaders for CpvPicker / FilterBuilder (kept stable across renders). */
export const useFilterSources = (cpvCodes: string[] = []): FilterBuilderDataSources => {
  const { data: authorityTypes } = useAuthorityTypes();
  const { data: cpvLabels } = useCpvLabels(cpvCodes);
  const authorityTypeOptions = useMemo(() => (authorityTypes ?? []).map((t) => ({ id: t.value, label: t.value })), [authorityTypes]);
  return useMemo(() => ({ searchCpv: searchCpvCodes, loadCpvChildren, cpvLabels, authorityTypes: authorityTypeOptions }), [cpvLabels, authorityTypeOptions]);
};
