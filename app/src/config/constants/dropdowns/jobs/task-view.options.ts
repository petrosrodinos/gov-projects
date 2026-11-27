export const TaskViewOptions: { id: "mine" | "all" | "overdue"; label: string }[] = [
  { id: "mine", label: "My tasks" },
  { id: "all", label: "All tasks" },
  { id: "overdue", label: "Overdue" },
];

export const TaskSortOptions: { id: "due_date" | "priority" | "created_at"; label: string }[] = [
  { id: "due_date", label: "Due date" },
  { id: "priority", label: "Priority" },
  { id: "created_at", label: "Newest" },
];
