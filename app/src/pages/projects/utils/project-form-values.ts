import type { CreateProjectDto, ProjectDetail, ProjectFilter } from "@/features/projects/interfaces/projects.interfaces";
import type { ProjectWizardFormValues } from "@/features/projects/validation-schemas/projects.schema";
import { EMPTY_FILTER, countAdvancedOnly, pruneFilter } from "@/features/projects/utils/project-filter.utils";
import { DEFAULT_PROJECT_COLOR } from "@/config/constants/dropdowns/projects/project-form.options";

export const PRIMARY_FILTER_NAME = "Primary criteria";

/** The filter edited by the wizard: first active filter, else the first one. */
export const getPrimaryFilter = (project: ProjectDetail | undefined): ProjectFilter | undefined => project?.filters.find((f) => f.is_active) ?? project?.filters[0];

export const emptyProjectFormValues: ProjectWizardFormValues = {
  name: "",
  description: "",
  goals: "",
  color: DEFAULT_PROJECT_COLOR,
  status: "ACTIVE",
  stages: ["REQUEST", "TENDER"],
  definition: EMPTY_FILTER,
  use_advanced: false,
  semantic_criteria: "",
  notifications_enabled: true,
  channels: ["IN_APP"],
  min_score: 60,
  deadline_within_days: 14,
  min_budget: undefined,
};

export const projectToFormValues = (project: ProjectDetail): ProjectWizardFormValues => {
  const primary = getPrimaryFilter(project);
  const definition = primary?.definition ?? EMPTY_FILTER;
  return {
    ...emptyProjectFormValues,
    name: project.name,
    description: project.description ?? "",
    goals: project.goals ?? "",
    color: project.color ?? DEFAULT_PROJECT_COLOR,
    status: project.status,
    stages: project.stages,
    definition,
    use_advanced: countAdvancedOnly(definition) > 0,
    semantic_criteria: primary?.semantic_criteria ?? "",
  };
};

const optionalText = (v: string) => (v.trim() ? v.trim() : undefined);

export const formValuesToCreateDto = (v: ProjectWizardFormValues): CreateProjectDto => ({
  name: v.name.trim(),
  description: optionalText(v.description),
  goals: optionalText(v.goals),
  color: v.color,
  stages: v.stages,
  status: v.status,
  filter: { name: PRIMARY_FILTER_NAME, definition: pruneFilter(v.definition), semantic_criteria: optionalText(v.semantic_criteria), is_active: true },
  notifications: {
    enabled: v.notifications_enabled,
    channels: v.channels,
    min_score: v.min_score,
    deadline_within_days: v.deadline_within_days,
    min_budget: v.min_budget,
  },
});
