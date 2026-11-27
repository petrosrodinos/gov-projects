import { HealthCheckStatus, type HealthCheckStatusType } from "@/features/health/interfaces/health.interfaces";

/** Labels for the public /health endpoint statuses. */
export const HealthCheckStatusFormOptions: { id: HealthCheckStatusType; label: string }[] = [
  { id: HealthCheckStatus.OK, label: "Operational" },
  { id: HealthCheckStatus.DOWN, label: "Down" },
  { id: HealthCheckStatus.NOT_CONFIGURED, label: "Not configured" },
];
