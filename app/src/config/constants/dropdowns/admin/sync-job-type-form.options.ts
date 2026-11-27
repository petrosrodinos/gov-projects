import { SyncJobTypes, type ManualSyncJobType, type SyncJobType } from "@/features/admin/interfaces/admin.interfaces";

export const SyncJobTypeFormOptions: { id: SyncJobType; label: string }[] = [
  { id: SyncJobTypes.INCREMENTAL, label: "Incremental" },
  { id: SyncJobTypes.BACKFILL, label: "Backfill" },
  { id: SyncJobTypes.REFERENCE, label: "Reference" },
  { id: SyncJobTypes.ENRICHMENT, label: "Enrichment" },
  { id: SyncJobTypes.HEALTH, label: "Health check" },
];

export function getSyncJobTypeLabel(type: SyncJobType | string): string {
  return SyncJobTypeFormOptions.find((o) => o.id === type)?.label ?? type;
}

/** Job types an admin can trigger from the sources page, with help copy. */
export const ManualSyncJobTypeOptions: { id: ManualSyncJobType; label: string; description: string }[] = [
  { id: SyncJobTypes.INCREMENTAL, label: "Incremental", description: "Fetch records changed since the last checkpoint." },
  { id: SyncJobTypes.BACKFILL, label: "Backfill", description: "Re-walk the historical window. Slower and heavier on the source." },
];
