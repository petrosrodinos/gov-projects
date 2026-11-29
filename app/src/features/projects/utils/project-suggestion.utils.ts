import type { ProjectSuggestion, ProjectSuggestionCurrent } from "../interfaces/projects.interfaces";
import type { ProjectWizardFormValues } from "../validation-schemas/projects.schema";
import { getBudget, getQuickList, setBudget, setQuickList } from "./project-filter.utils";

/** Fields whose value is a form default until the user touches it (so AI may replace them while untouched). */
export interface SuggestionDirtyFlags {
  stages: boolean;
  min_score: boolean;
  deadline_within_days: boolean;
}

/** Case-insensitive union: keeps every existing item (and its order), appends only genuinely new ones. */
const union = (existing: string[], extra: string[]): string[] => {
  const seen = new Set(existing.map((x) => x.trim().toLowerCase()));
  const out = [...existing];
  for (const item of extra) {
    const key = item.trim().toLowerCase();
    if (key && !seen.has(key)) {
      seen.add(key);
      out.push(item.trim());
    }
  }
  return out;
};

/** Appends AI text after the user's text (never replaces it); skips text the user already has; respects the max length. */
const appendText = (existing: string, addition: string, separator: string, max: number): string => {
  const add = addition.trim();
  if (!add) return existing;
  if (!existing.trim()) return add.slice(0, max);
  if (existing.toLowerCase().includes(add.toLowerCase())) return existing;
  return `${existing.trimEnd()}${separator}${add}`.slice(0, max);
};

/** Snapshot of what the user has already entered, sent to the AI as context. */
export const toSuggestionCurrent = (v: ProjectWizardFormValues, stagesTouched: boolean): ProjectSuggestionCurrent => {
  const budget = getBudget(v.definition);
  return {
    name: v.name.trim() || undefined,
    description: v.description.trim() || undefined,
    goals: v.goals.trim() || undefined,
    semantic_criteria: v.semantic_criteria.trim() || undefined,
    stages: stagesTouched ? v.stages : undefined,
    keywords: getQuickList(v.definition, "keywords"),
    excluded_keywords: getQuickList(v.definition, "excluded"),
    cpv_codes: getQuickList(v.definition, "cpv"),
    regions: getQuickList(v.definition, "regions"),
    procedure_types: getQuickList(v.definition, "procedure_types"),
    min_budget: budget.min,
    max_budget: budget.max,
  };
};

/**
 * Merges an AI suggestion into the current form values WITHOUT removing anything the user entered:
 * lists are unioned, text fields are appended to, the name / budget bounds are only filled when empty,
 * and untouched defaults (stages, alert thresholds) are replaced.
 */
export const mergeSuggestion = (v: ProjectWizardFormValues, s: ProjectSuggestion, dirty: SuggestionDirtyFlags): Partial<ProjectWizardFormValues> => {
  let def = v.definition;
  def = setQuickList(def, "keywords", union(getQuickList(def, "keywords"), s.keywords));
  def = setQuickList(def, "excluded", union(getQuickList(def, "excluded"), s.excluded_keywords));
  def = setQuickList(def, "cpv", union(getQuickList(def, "cpv"), s.cpv_codes));
  def = setQuickList(def, "regions", union(getQuickList(def, "regions"), s.regions));
  def = setQuickList(def, "procedure_types", union(getQuickList(def, "procedure_types"), s.procedure_types));

  // Budget: keep the user's bounds, fill only the missing side, and never produce min > max.
  const budget = getBudget(def);
  const min = budget.min ?? s.min_budget ?? undefined;
  const max = budget.max ?? s.max_budget ?? undefined;
  if (min === undefined || max === undefined || min <= max) def = setBudget(def, min, max);

  return {
    definition: def,
    name: v.name.trim() ? v.name : s.name,
    description: appendText(v.description, s.description, "\n\n", 4000),
    goals: appendText(v.goals, s.goals, "\n", 4000),
    semantic_criteria: appendText(v.semantic_criteria, s.semantic_criteria, "\n", 2000),
    stages: dirty.stages ? (union(v.stages, s.stages) as ProjectWizardFormValues["stages"]) : s.stages.length ? s.stages : v.stages,
    min_score: dirty.min_score ? v.min_score : s.min_score,
    deadline_within_days: dirty.deadline_within_days ? v.deadline_within_days : s.deadline_within_days,
  };
};
