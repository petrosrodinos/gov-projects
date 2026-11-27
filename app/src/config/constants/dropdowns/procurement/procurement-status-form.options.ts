import { ProcurementStatuses, ConsultationStatuses, type ProcurementStatus, type ConsultationStatus } from "@/features/procurement/interfaces/procurement.interfaces";

export const ProcurementStatusFormOptions: { id: ProcurementStatus; label: string }[] = [
  { id: ProcurementStatuses.UPCOMING, label: "Upcoming" },
  { id: ProcurementStatuses.ACTIVE, label: "Active" },
  { id: ProcurementStatuses.CLOSED, label: "Closed" },
  { id: ProcurementStatuses.AWARDED, label: "Awarded" },
  { id: ProcurementStatuses.CONTRACTED, label: "Contracted" },
  { id: ProcurementStatuses.PAID, label: "Paid" },
  { id: ProcurementStatuses.HISTORICAL, label: "Historical" },
  { id: ProcurementStatuses.CANCELLED, label: "Cancelled" },
  { id: ProcurementStatuses.UNKNOWN, label: "Unknown" },
];

export const ProcurementStatusFilterOptions: { id: ProcurementStatus | "all"; label: string }[] = [{ id: "all", label: "All statuses" }, ...ProcurementStatusFormOptions];

export const ProcurementStatusDescriptionOptions: Record<ProcurementStatus, string> = {
  UPCOMING: "Preliminary consultation or approved request — not yet a tender",
  ACTIVE: "Accepting offers — the only biddable state",
  CLOSED: "Deadline passed, no award yet",
  AWARDED: "Award decision published",
  CONTRACTED: "Contract signed",
  PAID: "Payment recorded",
  HISTORICAL: "Archive / market-intelligence record",
  CANCELLED: "Procedure cancelled",
  UNKNOWN: "Source did not provide status",
};

export const getProcurementStatusLabel = (status: ProcurementStatus | string) => ProcurementStatusFormOptions.find((o) => o.id === status)?.label ?? status;

export const ConsultationStatusFormOptions: { id: ConsultationStatus; label: string }[] = [
  { id: ConsultationStatuses.OPEN, label: "Open" },
  { id: ConsultationStatuses.CLOSED, label: "Closed" },
  { id: ConsultationStatuses.CANCELLED, label: "Cancelled" },
  { id: ConsultationStatuses.UNKNOWN, label: "Unknown" },
];
export const ConsultationStatusFilterOptions: { id: ConsultationStatus | "all"; label: string }[] = [{ id: "all", label: "All statuses" }, ...ConsultationStatusFormOptions];
