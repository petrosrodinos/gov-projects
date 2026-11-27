/** Filter builder vocabulary (spec §17, §52). Mirrors api modules/filters. */
export type FilterValueKind = "text-list" | "cpv" | "number-range" | "region" | "enum" | "date" | "authority-type";

export interface FilterFieldOption {
  id: string;
  label: string;
  group: string;
  kind: FilterValueKind;
  operators: string[];
  enumOptions?: "status" | "stage" | "procedure" | "contract";
}

export const FilterFieldOptions: FilterFieldOption[] = [
  { id: "keyword", label: "Keywords", group: "Text", kind: "text-list", operators: ["contains_any", "contains_all"] },
  { id: "phrase", label: "Exact phrases", group: "Text", kind: "text-list", operators: ["contains_any"] },
  { id: "exclude_keyword", label: "Excluded keywords", group: "Text", kind: "text-list", operators: ["contains_any"] },
  { id: "cpv", label: "CPV (exact)", group: "CPV", kind: "cpv", operators: ["in", "not_in"] },
  { id: "cpv_tree", label: "CPV category (incl. children)", group: "CPV", kind: "cpv", operators: ["in"] },
  { id: "budget", label: "Estimated budget", group: "Financial", kind: "number-range", operators: ["between", "gte", "lte"] },
  { id: "award_value", label: "Contract / award value", group: "Financial", kind: "number-range", operators: ["between", "gte", "lte"] },
  { id: "region", label: "Region", group: "Geography", kind: "region", operators: ["in", "not_in"] },
  { id: "city", label: "Municipality / city", group: "Geography", kind: "text-list", operators: ["contains_any"] },
  { id: "authority_name", label: "Authority name", group: "Contracting authority", kind: "text-list", operators: ["contains_any"] },
  { id: "authority_type", label: "Authority type", group: "Contracting authority", kind: "authority-type", operators: ["in", "not_in"] },
  { id: "status", label: "Lifecycle status", group: "Procurement stage", kind: "enum", enumOptions: "status", operators: ["in", "not_in"] },
  { id: "stage", label: "Stage", group: "Procurement stage", kind: "enum", enumOptions: "stage", operators: ["in", "not_in"] },
  { id: "procedure_type", label: "Procedure", group: "Procedure", kind: "enum", enumOptions: "procedure", operators: ["in", "not_in"] },
  { id: "contract_type", label: "Contract type", group: "Procedure", kind: "enum", enumOptions: "contract", operators: ["in", "not_in"] },
  { id: "published_at", label: "Publication date", group: "Dates", kind: "date", operators: ["within_last_days", "between"] },
  { id: "deadline", label: "Submission deadline", group: "Dates", kind: "date", operators: ["after_now", "within_next_days", "between"] },
  { id: "award_date", label: "Award date", group: "Dates", kind: "date", operators: ["within_last_days", "between"] },
  { id: "contract_date", label: "Contract date", group: "Dates", kind: "date", operators: ["within_last_days", "between"] },
];

export const FilterOperatorOptions: { id: string; label: string }[] = [
  { id: "in", label: "is any of" },
  { id: "not_in", label: "is none of" },
  { id: "contains_any", label: "contains any" },
  { id: "contains_all", label: "contains all" },
  { id: "gte", label: "at least" },
  { id: "lte", label: "at most" },
  { id: "between", label: "between" },
  { id: "within_next_days", label: "within next (days)" },
  { id: "within_last_days", label: "within last (days)" },
  { id: "after_now", label: "is in the future" },
];

export const getFilterFieldLabel = (id: string) => FilterFieldOptions.find((f) => f.id === id)?.label ?? id;
