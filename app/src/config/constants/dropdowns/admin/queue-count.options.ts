/** Labels for BullMQ job-state counters, in display order. */
export const QueueCountOptions: { id: "waiting" | "active" | "completed" | "failed" | "delayed"; label: string }[] = [
  { id: "waiting", label: "Waiting" },
  { id: "active", label: "Active" },
  { id: "completed", label: "Completed" },
  { id: "failed", label: "Failed" },
  { id: "delayed", label: "Delayed" },
];
