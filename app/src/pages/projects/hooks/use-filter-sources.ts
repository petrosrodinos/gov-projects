import { useMemo } from "react";
import { useAuthorityTypes, useCpvLabels } from "@/features/reference/hooks/use-reference";
import type { FilterBuilderDataSources } from "@/components/ui/filter-builder";

/** Lookup data for FilterBuilder and the project form (CPV labels, authority types). The CPV picker loads its own data. */
export const useFilterSources = (cpvCodes: string[] = []): FilterBuilderDataSources => {
  const { data: authorityTypes } = useAuthorityTypes();
  const { data: cpvLabels } = useCpvLabels(cpvCodes);
  const authorityTypeOptions = useMemo(() => (authorityTypes ?? []).map((t) => ({ id: t.value, label: t.value })), [authorityTypes]);
  return useMemo(() => ({ cpvLabels, authorityTypes: authorityTypeOptions }), [cpvLabels, authorityTypeOptions]);
};
