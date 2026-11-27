import { isFilterGroup, type FilterCondition, type FilterGroup } from "@/features/procurement/interfaces/procurement.interfaces";
import { FilterOperatorOptions, getFilterFieldLabel } from "@/config/constants/dropdowns/shared/filter-field.options";
import { getRegionLabel } from "@/config/constants/dropdowns/shared/region.options";
import { ProcurementStatusFormOptions } from "@/config/constants/dropdowns/procurement/procurement-status-form.options";
import { ContractTypeFormOptions, ProcedureTypeFormOptions, ProcurementStageFormOptions } from "@/config/constants/dropdowns/procurement/procurement-type-form.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { formatDate, formatMoney } from "@/lib/format";

const ENUM_LABELS: Record<string, { id: string; label: string }[]> = {
  status: ProcurementStatusFormOptions,
  stage: ProcurementStageFormOptions,
  procedure_type: ProcedureTypeFormOptions,
  contract_type: ContractTypeFormOptions,
};

const MONEY_FIELDS = ["budget", "award_value"];
const DATE_FIELDS = ["published_at", "deadline", "award_date", "contract_date"];

const valueText = (c: FilterCondition, cpvLabels?: Record<string, string>): string => {
  const v = c.value;
  if (c.operator === "after_now") return "";
  if (Array.isArray(v)) {
    const items = v.map((x) => {
      const s = String(x);
      if (c.field === "region") return getRegionLabel(s) ?? s;
      if (ENUM_LABELS[c.field]) return getDropdownOptionLabel(ENUM_LABELS[c.field], s);
      if ((c.field === "cpv" || c.field === "cpv_tree") && cpvLabels?.[s]) return `${s} ${cpvLabels[s]}`;
      return s;
    });
    return items.length > 3 ? `${items.slice(0, 3).join(", ")} +${items.length - 3}` : items.join(", ");
  }
  if (v && typeof v === "object") {
    const fmt = (x: string | number | undefined) => (x === undefined ? "…" : MONEY_FIELDS.includes(c.field) ? (formatMoney(Number(x)) ?? String(x)) : DATE_FIELDS.includes(c.field) ? (formatDate(String(x)) ?? String(x)) : String(x));
    return `${fmt(v.from)} – ${fmt(v.to)}`;
  }
  if (typeof v === "number" && MONEY_FIELDS.includes(c.field)) return formatMoney(v) ?? String(v);
  if (typeof v === "number" && DATE_FIELDS.includes(c.field)) return `${v} days`;
  return v === undefined ? "" : String(v);
};

/** "Keywords contains any: software, ERP" */
export const describeCondition = (c: FilterCondition, cpvLabels?: Record<string, string>): string => {
  const op = getDropdownOptionLabel(FilterOperatorOptions, c.operator);
  const value = valueText(c, cpvLabels);
  return `${getFilterFieldLabel(c.field)} ${op}${value ? `: ${value}` : ""}`;
};

export interface SummaryChip {
  text: string;
  /** Joiner of the group this chip belongs to. */
  op: "AND" | "OR";
  depth: number;
}

/** Flattens a filter tree into readable chips (nested groups are indented by depth). */
export const summarizeFilter = (def: FilterGroup, cpvLabels?: Record<string, string>, depth = 0): SummaryChip[] =>
  def.conditions.flatMap((c) => (isFilterGroup(c) ? summarizeFilter(c, cpvLabels, depth + 1) : [{ text: describeCondition(c, cpvLabels), op: def.op, depth }]));

/** Collects every CPV code referenced in a tree (for label lookups). */
export const collectCpvCodes = (def: FilterGroup | null | undefined): string[] => {
  if (!def) return [];
  return def.conditions.flatMap((c) => (isFilterGroup(c) ? collectCpvCodes(c) : (c.field === "cpv" || c.field === "cpv_tree") && Array.isArray(c.value) ? c.value.map(String) : []));
};
