export const NotificationTypeFormOptions: { id: string; label: string }[] = [
  { id: "NEW_MATCH", label: "New matching opportunity" },
  { id: "HIGH_SCORE_MATCH", label: "High match score (≥ 80)" },
  { id: "BUDGET_MATCH", label: "Budget above threshold" },
  { id: "DEADLINE_APPROACHING", label: "Deadline approaching" },
  { id: "NEW_CONSULTATION", label: "New consultation" },
  { id: "STATUS_CHANGED", label: "Competition status changed" },
  { id: "SIMILAR_HISTORICAL", label: "Similar competition awarded" },
  { id: "ASSIGNMENT", label: "Assigned to me" },
  { id: "MENTION", label: "Mentioned" },
  { id: "TASK_ASSIGNED", label: "Task assigned" },
  { id: "SAVED_SEARCH_RESULTS", label: "Saved search results" },
  { id: "SYSTEM", label: "System" },
];

/** Events a user can subscribe to in rules (direct notifications are always delivered). */
export const NotificationRuleEventOptions = NotificationTypeFormOptions.filter((o) =>
  ["NEW_MATCH", "HIGH_SCORE_MATCH", "BUDGET_MATCH", "DEADLINE_APPROACHING", "NEW_CONSULTATION", "STATUS_CHANGED", "SIMILAR_HISTORICAL"].includes(o.id),
);

export const NotificationChannelFormOptions: { id: string; label: string }[] = [
  { id: "IN_APP", label: "In-app" },
  { id: "EMAIL", label: "Email" },
];

export const ScheduleFrequencyFormOptions: { id: string; label: string }[] = [
  { id: "NONE", label: "Manual only" },
  { id: "DAILY", label: "Daily" },
  { id: "WEEKLY", label: "Weekly" },
];

export const SearchVisibilityFormOptions: { id: string; label: string }[] = [
  { id: "PRIVATE", label: "Only me" },
  { id: "ORGANIZATION", label: "Whole organization" },
];

export const SavedSearchScopeFormOptions: { id: string; label: string }[] = [
  { id: "opportunities", label: "Opportunities" },
  { id: "consultations", label: "Consultations" },
  { id: "historical", label: "Historical contracts" },
];
