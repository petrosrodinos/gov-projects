import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { AiUsageSortFields, AiUsageStatuses, type AiUsageLogFilters, type AiUsageLogQuery, type AiUsageSortField, type AiUsageStatus } from "@/features/ai-usage/interfaces/ai-usage.interfaces";

const DEFAULT_LIMIT = 25;
const LIMITS = [25, 50, 100];
const SORT_FIELDS = Object.values(AiUsageSortFields) as string[];
const STATUSES = Object.values(AiUsageStatuses) as string[];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const KEYS = ["page", "limit", "order_by", "order", "search", "feature", "model", "status", "organization_id", "user_id", "from", "to"] as const;

/**
 * AI usage table state (filters, sort, pagination) kept in the URL so a filtered view can be
 * shared or bookmarked. Invalid values in a hand-edited URL fall back to defaults.
 */
export function useAiUsageLogQuery() {
  const [params, setParams] = useSearchParams();

  const query = useMemo<AiUsageLogQuery>(() => {
    const get = (k: string) => params.get(k) || undefined;
    const page = Math.max(1, Number(params.get("page")) || 1);
    const limitRaw = Number(params.get("limit"));
    const orderBy = get("order_by");
    const status = get("status");
    const from = get("from");
    const to = get("to");
    return {
      page,
      limit: LIMITS.includes(limitRaw) ? limitRaw : DEFAULT_LIMIT,
      order_by: orderBy && SORT_FIELDS.includes(orderBy) ? (orderBy as AiUsageSortField) : AiUsageSortFields.CREATED_AT,
      order: get("order") === "asc" ? "asc" : "desc",
      search: get("search"),
      feature: get("feature"),
      model: get("model"),
      status: status && STATUSES.includes(status) ? (status as AiUsageStatus) : undefined,
      organization_id: get("organization_id"),
      user_id: get("user_id"),
      from: from && DAY.test(from) ? from : undefined,
      to: to && DAY.test(to) ? to : undefined,
    };
  }, [params]);

  const update = useCallback(
    (patch: Partial<AiUsageLogQuery>) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const key of KEYS) {
            if (!(key in patch)) continue;
            const value = patch[key];
            const isDefault = value === undefined || value === "" || (key === "page" && value === 1) || (key === "limit" && value === DEFAULT_LIMIT) || (key === "order_by" && value === AiUsageSortFields.CREATED_AT) || (key === "order" && value === "desc");
            if (isDefault) next.delete(key);
            else next.set(key, String(value));
          }
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  const filters = useMemo<AiUsageLogFilters>(
    () => ({ search: query.search, feature: query.feature, model: query.model, status: query.status, organization_id: query.organization_id, user_id: query.user_id, from: query.from, to: query.to }),
    [query],
  );

  return { query, filters, update };
}
