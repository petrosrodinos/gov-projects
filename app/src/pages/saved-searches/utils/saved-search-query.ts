import { countConditions } from "@/components/ui/filter-builder";
import { ConsultationStatusFormOptions, getProcurementStatusLabel } from "@/config/constants/dropdowns/procurement/procurement-status-form.options";
import { ContractTypeFormOptions, ProcedureTypeFormOptions } from "@/config/constants/dropdowns/procurement/procurement-type-form.options";
import { OpportunityFilterLabelOptions } from "@/config/constants/dropdowns/procurement/opportunity-filter.options";
import { getRegionLabel } from "@/config/constants/dropdowns/shared/region.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { formatDate, formatMoney } from "@/lib/format";
import { Routes } from "@/routes/routes";
import type { FilterGroup } from "@/features/procurement/interfaces/procurement.interfaces";
import type { SavedSearchScope } from "@/features/saved-searches/interfaces/saved-searches.interfaces";

const toStr = (v: unknown): string => (Array.isArray(v) ? v.join(",") : v !== null && typeof v === "object" ? JSON.stringify(v) : String(v ?? ""));
const csv = (v: unknown) => toStr(v).split(",").map((s) => s.trim()).filter(Boolean);
const label = (id: string) => getDropdownOptionLabel(OpportunityFilterLabelOptions, id);
const SKIP = new Set(["order_by", "order_direction", "page", "limit"]);
const MONEY_KEYS = new Set(["min_budget", "max_budget", "min_value", "max_value"]);
const DATE_KEYS = new Set(["date_from", "date_to", "deadline_from", "deadline_to", "published_from", "published_to"]);

/** Human-readable summary of a stored saved-search query (chips). */
export const summarizeSavedQuery = (scope: SavedSearchScope, query: Record<string, unknown>, projectNames: Record<string, string> = {}): string[] => {
  const out: string[] = [];
  Object.entries(query ?? {}).forEach(([key, raw]) => {
    if (SKIP.has(key) || raw === undefined || raw === null || raw === "") return;
    const value = toStr(raw);
    switch (key) {
      case "q":
        out.push(`${label("q")}: “${value}”`);
        break;
      case "status": {
        const names = csv(raw).map((s) => (scope === "consultations" ? getDropdownOptionLabel(ConsultationStatusFormOptions, s) : getProcurementStatusLabel(s)));
        out.push(`${label("status")}: ${names.join(", ")}`);
        break;
      }
      case "region":
        out.push(csv(raw).map((r) => getRegionLabel(r) ?? r).join(", "));
        break;
      case "cpv":
        out.push(`${label("cpv")} ${csv(raw).join(", ")}`);
        break;
      case "project_id":
        out.push(`${label("project_id")}: ${projectNames[value] ?? "linked project"}`);
        break;
      case "saved":
      case "assigned_to_me":
      case "biddable":
        if (value === "true") out.push(label(key));
        break;
      case "procedure_type":
        out.push(`${label(key)}: ${csv(raw).map((v) => getDropdownOptionLabel(ProcedureTypeFormOptions, v)).join(", ")}`);
        break;
      case "contract_type":
        out.push(`${label(key)}: ${csv(raw).map((v) => getDropdownOptionLabel(ContractTypeFormOptions, v)).join(", ")}`);
        break;
      case "filter": {
        try {
          const n = countConditions(JSON.parse(value) as FilterGroup);
          if (n) out.push(`${label("filter")} (${n})`);
        } catch {
          /* ignore malformed */
        }
        break;
      }
      default:
        if (MONEY_KEYS.has(key)) out.push(`${label(key)} ${formatMoney(Number(value), true) ?? value}`);
        else if (DATE_KEYS.has(key)) out.push(`${label(key)} ${formatDate(value) ?? value}`);
        else out.push(`${label(key)}: ${value}`);
    }
  });
  return out;
};

/** Frontend URL that reproduces a saved search in its list page. */
export const savedSearchUrl = (scope: SavedSearchScope, query: Record<string, unknown>): string => {
  const sp = new URLSearchParams();
  Object.entries(query ?? {}).forEach(([k, v]) => {
    if (v === undefined || v === null || v === "" || k === "page" || k === "limit") return;
    sp.set(k, toStr(v));
  });
  // Opportunities/consultations default to Active+Upcoming / Open when `status` is absent — a saved search without status means "any".
  if ((scope === "opportunities" || scope === "consultations") && !sp.has("status")) sp.set("status", "any");
  const base = scope === "consultations" ? Routes.consultations.root : scope === "historical" ? Routes.competitions.root : Routes.opportunities.root;
  const qs = sp.toString();
  return qs ? `${base}?${qs}` : base;
};
