import { SystemCheckStatuses, type SystemCheckStatus } from "@/features/admin/interfaces/admin.interfaces";

export const SystemCheckStatusFormOptions: { id: SystemCheckStatus; label: string }[] = [
  { id: SystemCheckStatuses.OK, label: "Operational" },
  { id: SystemCheckStatuses.DOWN, label: "Down" },
];
