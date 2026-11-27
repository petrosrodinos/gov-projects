import { countConditions } from "@/components/ui/filter-builder";
import { DefaultOpportunityStatuses } from "@/config/constants/dropdowns/procurement/opportunity-filter.options";
import { ProcurementStatuses, isFilterGroup, type FilterCondition, type FilterGroup, type ProcurementStatus } from "@/features/procurement/interfaces/procurement.interfaces";
import type { OpportunityQuery, OpportunitySortKey } from "@/features/opportunities/interfaces/opportunities.interfaces";

export type OpportunityView = "cards" | "table";

/** URL-backed search state. URL param names mirror the API (`assigned_to_me`, `order_by`, `filter`, …). */
export interface OpportunitySearchState {
  q: string;
  /** Empty array = any status. */
  statuses: ProcurementStatus[];
  projectId?: string;
  cpv: string[];
  regions: string[];
  minBudget?: number;
  maxBudget?: number;
  deadlineDays?: number;
  saved: boolean;
  mine: boolean;
  filter: FilterGroup | null;
  orderBy: OpportunitySortKey;
  page: number;
  limit: number;
  view: OpportunityView;
}

const SORT_KEYS: OpportunitySortKey[] = ["published_at", "deadline", "value", "score", "relevance"];
const VALID_STATUSES = new Set<string>(Object.values(ProcurementStatuses));
const ANY = "any";

const csv = (v: string | null) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : []);
const num = (v: string | null) => (v !== null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : undefined);

const parseFilter = (raw: string | null): FilterGroup | null => {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && Array.isArray(parsed.conditions) ? (parsed as FilterGroup) : null;
  } catch {
    return null;
  }
};

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

export const parseOpportunitySearchParams = (sp: URLSearchParams): OpportunitySearchState => {
  const statusParam = sp.get("status");
  const statuses = statusParam === null ? [...DefaultOpportunityStatuses] : statusParam === ANY ? [] : (csv(statusParam).filter((s) => VALID_STATUSES.has(s)) as ProcurementStatus[]);
  const order = sp.get("order_by") as OpportunitySortKey | null;
  const limit = num(sp.get("limit"));
  return {
    q: sp.get("q") ?? "",
    statuses,
    projectId: sp.get("project_id") || undefined,
    cpv: csv(sp.get("cpv")),
    regions: csv(sp.get("region")),
    minBudget: num(sp.get("min_budget")),
    maxBudget: num(sp.get("max_budget")),
    deadlineDays: num(sp.get("deadline")),
    saved: sp.get("saved") === "true",
    mine: sp.get("assigned_to_me") === "true",
    filter: parseFilter(sp.get("filter")),
    orderBy: order && SORT_KEYS.includes(order) ? order : "published_at",
    page: Math.max(1, num(sp.get("page")) ?? 1),
    limit: limit && [25, 50, 100].includes(limit) ? limit : 25,
    view: sp.get("view") === "cards" ? "cards" : "table",
  };
};

export const toOpportunitySearchParams = (s: OpportunitySearchState): URLSearchParams => {
  const sp = new URLSearchParams();
  if (s.q.trim()) sp.set("q", s.q.trim());
  if (!sameSet(s.statuses, DefaultOpportunityStatuses)) sp.set("status", s.statuses.length ? s.statuses.join(",") : ANY);
  if (s.projectId) sp.set("project_id", s.projectId);
  if (s.cpv.length) sp.set("cpv", s.cpv.join(","));
  if (s.regions.length) sp.set("region", s.regions.join(","));
  if (s.minBudget !== undefined) sp.set("min_budget", String(s.minBudget));
  if (s.maxBudget !== undefined) sp.set("max_budget", String(s.maxBudget));
  if (s.deadlineDays) sp.set("deadline", String(s.deadlineDays));
  if (s.saved) sp.set("saved", "true");
  if (s.mine) sp.set("assigned_to_me", "true");
  if (s.filter && countConditions(s.filter) > 0) sp.set("filter", JSON.stringify(s.filter));
  if (s.orderBy !== "published_at") sp.set("order_by", s.orderBy);
  if (s.page > 1) sp.set("page", String(s.page));
  if (s.limit !== 25) sp.set("limit", String(s.limit));
  if (s.view !== "table") sp.set("view", s.view);
  return sp;
};

/** Advanced tree AND the deadline window, as one API filter tree (keeps saved searches relative to "now"). */
export const combinedFilter = (s: OpportunitySearchState): FilterGroup | null => {
  const nodes: (FilterCondition | FilterGroup)[] = [];
  if (s.filter && countConditions(s.filter) > 0) nodes.push(s.filter);
  if (s.deadlineDays) nodes.push({ field: "deadline", operator: "within_next_days", value: s.deadlineDays });
  if (!nodes.length) return null;
  if (nodes.length === 1 && isFilterGroup(nodes[0])) return nodes[0];
  return { op: "AND", conditions: nodes };
};

export const toOpportunityApiQuery = (s: OpportunitySearchState): OpportunityQuery => {
  const filter = combinedFilter(s);
  return {
    page: s.page,
    limit: s.limit,
    q: s.q.trim() || undefined,
    status: s.statuses.length ? s.statuses : undefined,
    project_id: s.projectId,
    cpv: s.cpv.length ? s.cpv : undefined,
    region: s.regions.length ? s.regions : undefined,
    min_budget: s.minBudget,
    max_budget: s.maxBudget,
    saved: s.saved || undefined,
    assigned_to_me: s.mine || undefined,
    filter: filter ? JSON.stringify(filter) : undefined,
    order_by: s.orderBy,
  };
};

/** Query stored on a saved search (no pagination). */
export const toOpportunitySavedQuery = (s: OpportunitySearchState): Record<string, unknown> => {
  const rest: Partial<OpportunityQuery> = { ...toOpportunityApiQuery(s) };
  delete rest.page;
  delete rest.limit;
  return Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined));
};

/** Number of active quick + advanced filters (excluding the default status selection). */
export const activeFilterCount = (s: OpportunitySearchState): number =>
  (s.q.trim() ? 1 : 0) +
  (sameSet(s.statuses, DefaultOpportunityStatuses) ? 0 : 1) +
  (s.projectId ? 1 : 0) +
  (s.cpv.length ? 1 : 0) +
  (s.regions.length ? 1 : 0) +
  (s.minBudget !== undefined || s.maxBudget !== undefined ? 1 : 0) +
  (s.deadlineDays ? 1 : 0) +
  (s.saved ? 1 : 0) +
  (s.mine ? 1 : 0) +
  (s.filter ? countConditions(s.filter) : 0);

export const isDefaultStatusSelection = (statuses: string[]) => sameSet(statuses, DefaultOpportunityStatuses);
