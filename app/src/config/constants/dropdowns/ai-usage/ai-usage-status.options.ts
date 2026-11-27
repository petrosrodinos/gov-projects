import { AiUsageStatuses, type AiUsageStatus } from "@/features/ai-usage/interfaces/ai-usage.interfaces";

export const AiUsageStatusOptions: { id: AiUsageStatus; label: string; description: string }[] = [
  { id: AiUsageStatuses.SUCCESS, label: "Success", description: "Answered by the AI provider and billed." },
  { id: AiUsageStatuses.CACHED, label: "Cached", description: "Served from cache — no provider call, no cost." },
  { id: AiUsageStatuses.FAILED, label: "Failed", description: "The provider call failed; nothing was billed." },
  { id: AiUsageStatuses.BLOCKED, label: "Blocked", description: "Rejected before the provider because a monthly organization limit was reached." },
];

/** Toolbar filter ("all" = no status filter). */
export const AiUsageStatusFilterOptions: { id: string; label: string }[] = [{ id: "all", label: "All statuses" }, ...AiUsageStatusOptions.map(({ id, label }) => ({ id, label }))];
