export const TaskStatusFormOptions: { id: string; label: string }[] = [
  { id: "TODO", label: "To do" },
  { id: "IN_PROGRESS", label: "In progress" },
  { id: "DONE", label: "Done" },
  { id: "CANCELLED", label: "Cancelled" },
];
export const TaskStatusFilterOptions: { id: string; label: string }[] = [{ id: "all", label: "All statuses" }, ...TaskStatusFormOptions];

export const TaskPriorityFormOptions: { id: string; label: string }[] = [
  { id: "LOW", label: "Low" },
  { id: "MEDIUM", label: "Medium" },
  { id: "HIGH", label: "High" },
  { id: "URGENT", label: "Urgent" },
];

export const ProposalStatusFormOptions: { id: string; label: string }[] = [
  { id: "DRAFT", label: "Draft" },
  { id: "IN_REVIEW", label: "In review" },
  { id: "APPROVED", label: "Approved" },
  { id: "SUBMITTED", label: "Submitted" },
  { id: "ARCHIVED", label: "Archived" },
];
export const ProposalStatusFilterOptions: { id: string; label: string }[] = [{ id: "all", label: "All statuses" }, ...ProposalStatusFormOptions];

export const ProjectStatusFormOptions: { id: string; label: string }[] = [
  { id: "ACTIVE", label: "Active" },
  { id: "PAUSED", label: "Paused" },
  { id: "ARCHIVED", label: "Archived" },
];

export const SyncStatusFormOptions: { id: string; label: string }[] = [
  { id: "QUEUED", label: "Queued" },
  { id: "RUNNING", label: "Running" },
  { id: "SUCCEEDED", label: "Succeeded" },
  { id: "PARTIAL", label: "Partial" },
  { id: "FAILED", label: "Failed" },
];
