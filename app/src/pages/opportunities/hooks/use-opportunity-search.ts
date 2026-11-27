import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { parseOpportunitySearchParams, toOpportunitySearchParams, type OpportunitySearchState } from "../utils/opportunity-search-params";

/** URL search params ⇄ typed search state (UI state only). Changing a filter resets to page 1. */
export const useOpportunitySearch = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const state = useMemo(() => parseOpportunitySearchParams(searchParams), [searchParams]);

  const update = useCallback(
    (patch: Partial<OpportunitySearchState>, options: { keepPage?: boolean } = {}) => {
      setSearchParams(
        (prev) => {
          const current = parseOpportunitySearchParams(prev);
          const next = { ...current, ...patch, ...(options.keepPage || "page" in patch ? {} : { page: 1 }) };
          return toOpportunitySearchParams(next);
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const clearFilters = useCallback(() => {
    setSearchParams(
      (prev) => {
        const current = parseOpportunitySearchParams(prev);
        const reset = parseOpportunitySearchParams(new URLSearchParams());
        return toOpportunitySearchParams({ ...reset, view: current.view, orderBy: current.orderBy, limit: current.limit });
      },
      { replace: true },
    );
  }, [setSearchParams]);

  return { state, update, clearFilters };
};
