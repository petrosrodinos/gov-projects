import { ProjectStatusFormOptions } from "@/config/constants/dropdowns/jobs/task-form.options";

/** Project colour swatches (user-pickable). Teal is intentionally excluded — it is reserved for AI. */
export const ProjectColorOptions: { id: string; label: string }[] = [
  { id: "#1e3a5f", label: "Navy" },
  { id: "#1d4ed8", label: "Blue" },
  { id: "#7c3aed", label: "Violet" },
  { id: "#db2777", label: "Pink" },
  { id: "#b91c1c", label: "Red" },
  { id: "#d97706", label: "Amber" },
  { id: "#15803d", label: "Green" },
  { id: "#0e7490", label: "Cyan" },
  { id: "#475569", label: "Slate" },
];

export const DEFAULT_PROJECT_COLOR = ProjectColorOptions[0].id;

export const ProjectStatusFilterOptions: { id: string; label: string }[] = [{ id: "all", label: "All statuses" }, ...ProjectStatusFormOptions];

export const ProjectWizardStepOptions: { id: "basics" | "monitor" | "notifications" | "review"; label: string; description: string }[] = [
  { id: "basics", label: "Basics", description: "Name, goals, colour and stages" },
  { id: "monitor", label: "What to monitor", description: "Keywords, CPV, budget and regions" },
  { id: "notifications", label: "Notifications", description: "How and when to alert you" },
  { id: "review", label: "Review", description: "Check everything before saving" },
];

export const ProjectTabOptions: { id: "overview" | "opportunities" | "consultations" | "saved-searches" | "analytics" | "alerts"; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "opportunities", label: "Opportunities" },
  { id: "consultations", label: "Consultations" },
  { id: "saved-searches", label: "Saved searches" },
  { id: "analytics", label: "Analytics" },
  { id: "alerts", label: "Alerts" },
];
