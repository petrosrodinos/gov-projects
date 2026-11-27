import { isFilterGroup, type FilterCondition, type FilterGroup } from "@/features/procurement/interfaces/procurement.interfaces";

/**
 * Quick-field ⇄ FilterGroup mapper. The filter tree is the single source of truth; the
 * wizard's quick fields read/write well-known top-level AND conditions of that tree, so the
 * quick form and the advanced FilterBuilder always edit the same definition.
 */
export const QuickListFields = {
  keywords: { field: "keyword", operator: "contains_any" },
  excluded: { field: "exclude_keyword", operator: "contains_any" },
  cpv: { field: "cpv_tree", operator: "in" },
  regions: { field: "region", operator: "in" },
  authority_types: { field: "authority_type", operator: "in" },
  procedure_types: { field: "procedure_type", operator: "in" },
} as const;
export type QuickListKey = keyof typeof QuickListFields;

export const EMPTY_FILTER: FilterGroup = { op: "AND", conditions: [] };

const isLeaf = (n: FilterCondition | FilterGroup): n is FilterCondition => !isFilterGroup(n);

const findIndex = (def: FilterGroup, field: string, operators: readonly string[]) => (def.op === "AND" ? def.conditions.findIndex((c) => isLeaf(c) && c.field === field && operators.includes(c.operator)) : -1);

/** Ensures the root is an AND group (wrapping an OR root) so quick conditions can be appended. */
const asAndRoot = (def: FilterGroup): FilterGroup => (def.op === "AND" ? def : def.conditions.length ? { op: "AND", conditions: [def] } : { op: "AND", conditions: [] });

export const getQuickList = (def: FilterGroup, key: QuickListKey): string[] => {
  const { field, operator } = QuickListFields[key];
  const i = findIndex(def, field, [operator]);
  if (i < 0) return [];
  const v = (def.conditions[i] as FilterCondition).value;
  return Array.isArray(v) ? v.map(String) : [];
};

export const setQuickList = (def: FilterGroup, key: QuickListKey, values: string[]): FilterGroup => {
  const { field, operator } = QuickListFields[key];
  const root = asAndRoot(def);
  const i = findIndex(root, field, [operator]);
  if (i >= 0) {
    return values.length ? { ...root, conditions: root.conditions.map((c, idx) => (idx === i ? { field, operator, value: values } : c)) } : { ...root, conditions: root.conditions.filter((_, idx) => idx !== i) };
  }
  return values.length ? { ...root, conditions: [...root.conditions, { field, operator, value: values }] } : root;
};

const BUDGET_OPS = ["between", "gte", "lte"] as const;

export const getBudget = (def: FilterGroup): { min?: number; max?: number } => {
  const i = findIndex(def, "budget", BUDGET_OPS);
  if (i < 0) return {};
  const c = def.conditions[i] as FilterCondition;
  const num = (v: unknown) => (v === undefined || v === null || v === "" || Number.isNaN(Number(v)) ? undefined : Number(v));
  if (c.operator === "between" && c.value && typeof c.value === "object" && !Array.isArray(c.value)) return { min: num(c.value.from), max: num(c.value.to) };
  if (c.operator === "gte") return { min: num(c.value) };
  if (c.operator === "lte") return { max: num(c.value) };
  return {};
};

export const setBudget = (def: FilterGroup, min: number | undefined, max: number | undefined): FilterGroup => {
  const root = asAndRoot(def);
  const i = findIndex(root, "budget", BUDGET_OPS);
  const condition: FilterCondition | null =
    min !== undefined && max !== undefined ? { field: "budget", operator: "between", value: { from: min, to: max } } : min !== undefined ? { field: "budget", operator: "gte", value: min } : max !== undefined ? { field: "budget", operator: "lte", value: max } : null;
  if (i >= 0) return condition ? { ...root, conditions: root.conditions.map((c, idx) => (idx === i ? condition : c)) } : { ...root, conditions: root.conditions.filter((_, idx) => idx !== i) };
  return condition ? { ...root, conditions: [...root.conditions, condition] } : root;
};

/** Number of conditions in the tree that the quick form cannot display. */
export const countAdvancedOnly = (def: FilterGroup): number => {
  if (def.op !== "AND") return def.conditions.length;
  const quick = Object.values(QuickListFields);
  return def.conditions.filter((c) => {
    if (!isLeaf(c)) return true;
    if (c.field === "budget" && (BUDGET_OPS as readonly string[]).includes(c.operator)) return false;
    return !quick.some((q) => q.field === c.field && q.operator === c.operator);
  }).length;
};

/** Removes empty leaf conditions and empty groups before sending to the API. */
export const pruneFilter = (def: FilterGroup): FilterGroup => ({
  op: def.op,
  conditions: def.conditions
    .map((c) => (isFilterGroup(c) ? pruneFilter(c) : c))
    .filter((c) => {
      if (isFilterGroup(c)) return c.conditions.length > 0;
      const v = c.value;
      if (c.operator === "after_now") return true;
      if (v === undefined || v === null || v === "") return false;
      if (Array.isArray(v)) return v.length > 0;
      if (typeof v === "object") return v.from !== undefined || v.to !== undefined;
      return true;
    }),
});

/** Opportunity list query params that reproduce a project's criteria (used for saved searches). */
export const filterToOpportunityQuery = (def: FilterGroup): Record<string, string> => {
  const pruned = pruneFilter(def);
  return pruned.conditions.length ? { filter: JSON.stringify(pruned) } : {};
};
