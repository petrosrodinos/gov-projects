import { HistoricalSorts, type HistoricalFilters, type HistoricalQuery, type HistoricalSort } from "../interfaces/historical.interfaces";
import type { ProcedureType } from "@/features/procurement/interfaces/procurement.interfaces";

/** Non-UI helpers mapping URL search params ⇄ historical filters ⇄ API query. */

const csv = (v: string | null) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : []);
const num = (v: string | null) => {
  if (v === null || v === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};
const str = (v: string | null) => (v && v.trim() ? v.trim() : undefined);
const dateOnly = (v: string | null) => (v ? v.slice(0, 10) : undefined);

/** Filter param keys owned by the historical filter bar (used to reset/clear). */
export const HISTORICAL_FILTER_KEYS = ["q", "cpv", "region", "authority_id", "authority_name", "supplier_id", "supplier_name", "min_value", "max_value", "min_budget", "max_budget", "date_from", "date_to", "procedure_type", "project_id"] as const;

export const parseHistoricalFilters = (sp: URLSearchParams): HistoricalFilters => ({
  q: str(sp.get("q")),
  cpv: csv(sp.get("cpv")),
  region: csv(sp.get("region")),
  authority_id: str(sp.get("authority_id")),
  authority_name: str(sp.get("authority_name")),
  supplier_id: str(sp.get("supplier_id")),
  supplier_name: str(sp.get("supplier_name")),
  // Opportunity-style saved searches / AI params use min_budget / max_budget.
  min_value: num(sp.get("min_value")) ?? num(sp.get("min_budget")),
  max_value: num(sp.get("max_value")) ?? num(sp.get("max_budget")),
  date_from: dateOnly(sp.get("date_from")),
  date_to: dateOnly(sp.get("date_to")),
  procedure_type: csv(sp.get("procedure_type")) as ProcedureType[],
  project_id: str(sp.get("project_id")),
});

/** Writes a filter patch into search params (removes empty values, resets page). */
export const applyHistoricalFilterPatch = (sp: URLSearchParams, patch: Partial<HistoricalFilters>): URLSearchParams => {
  const next = new URLSearchParams(sp);
  Object.entries(patch).forEach(([key, value]) => {
    if (key === "min_value") next.delete("min_budget");
    if (key === "max_value") next.delete("max_budget");
    if (value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0)) next.delete(key);
    else next.set(key, Array.isArray(value) ? value.join(",") : String(value));
  });
  next.delete("page");
  return next;
};

export const clearHistoricalFilters = (sp: URLSearchParams): URLSearchParams => {
  const next = new URLSearchParams(sp);
  HISTORICAL_FILTER_KEYS.forEach((k) => next.delete(k));
  next.delete("page");
  return next;
};

export const countHistoricalFilters = (f: HistoricalFilters): number =>
  [f.q, f.cpv.length, f.region.length, f.authority_id, f.supplier_id, f.min_value !== undefined, f.max_value !== undefined, f.date_from, f.date_to, f.procedure_type.length, f.project_id].filter(Boolean).length;

export const parseHistoricalSort = (v: string | null): HistoricalSort => (Object.values(HistoricalSorts) as string[]).includes(v ?? "") ? (v as HistoricalSort) : HistoricalSorts.DATE_DESC;

export const toHistoricalQuery = (f: HistoricalFilters, extra: { page?: number; limit?: number; sort?: HistoricalSort } = {}): HistoricalQuery => {
  const [by, direction] = (extra.sort ?? HistoricalSorts.DATE_DESC).split("_") as ["date" | "value", "asc" | "desc"];
  return {
    q: f.q,
    cpv: f.cpv.length ? f.cpv : undefined,
    region: f.region.length ? f.region : undefined,
    authority_id: f.authority_id ? [f.authority_id] : undefined,
    supplier_id: f.supplier_id,
    min_value: f.min_value,
    max_value: f.max_value,
    date_from: f.date_from,
    date_to: f.date_to ? `${f.date_to}T23:59:59.999Z` : undefined,
    procedure_type: f.procedure_type.length ? f.procedure_type : undefined,
    project_id: f.project_id,
    page: extra.page,
    limit: extra.limit,
    order_by: by,
    order_direction: direction,
  };
};

/** Serialises query objects for the API: arrays become CSV, empty values are dropped. */
export const serializeQuery = (query: object): Record<string, string | number> =>
  Object.fromEntries(
    Object.entries(query)
      .filter(([, v]) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0))
      .map(([k, v]) => [k, Array.isArray(v) ? v.join(",") : (v as string | number)]),
  );
