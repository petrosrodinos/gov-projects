import { SyncStatusFormOptions } from "@/config/constants/dropdowns/jobs/task-form.options";

export const SyncStatusFilterOptions: { id: string; label: string }[] = [{ id: "all", label: "All statuses" }, ...SyncStatusFormOptions];
