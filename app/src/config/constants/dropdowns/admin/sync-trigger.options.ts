/** Display text for SyncJob.triggered_by ("scheduler" or a user id). */
export const SyncTriggerOptions: { id: string; label: string }[] = [
  { id: "scheduler", label: "Scheduler" },
  { id: "manual", label: "Manual (admin)" },
];

export function getSyncTriggerLabel(triggeredBy: string | null | undefined): string {
  if (!triggeredBy) return "Unknown";
  const id = triggeredBy === "scheduler" ? "scheduler" : "manual";
  return SyncTriggerOptions.find((o) => o.id === id)?.label ?? triggeredBy;
}
