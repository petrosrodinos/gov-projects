import {
  ContractTypes,
  ProcedureTypes,
  ProcurementStages,
  type ContractType,
  type ProcedureType,
  type ProcurementStage,
} from "@/features/procurement/interfaces/procurement.interfaces";

export const ProcurementStageFormOptions: { id: ProcurementStage; label: string }[] = [
  { id: ProcurementStages.CONSULTATION, label: "Consultation" },
  { id: ProcurementStages.REQUEST, label: "Upcoming request" },
  { id: ProcurementStages.TENDER, label: "Active competition" },
  { id: ProcurementStages.AWARD, label: "Awarded" },
  { id: ProcurementStages.CONTRACT, label: "Contract" },
  { id: ProcurementStages.PAYMENT, label: "Payment" },
];
export const ProcurementStageDescriptionOptions: Record<ProcurementStage, string> = {
  CONSULTATION: "The authority is asking the market for feedback on a draft. No tender yet, so this is the earliest warning.",
  REQUEST: "An approved request or plan exists, but the tender is not published yet.",
  TENDER: "The tender is open and accepting offers. This is the only stage you can bid on.",
  AWARD: "The authority has announced who won.",
  CONTRACT: "The contract with the winner has been signed.",
  PAYMENT: "Payments to the supplier have been recorded.",
};

export const ProcurementStageFilterOptions: { id: ProcurementStage | "all"; label: string }[] = [{ id: "all", label: "All stages" }, ...ProcurementStageFormOptions];

export const ProcedureTypeFormOptions: { id: ProcedureType; label: string }[] = [
  { id: ProcedureTypes.OPEN, label: "Open" },
  { id: ProcedureTypes.RESTRICTED, label: "Restricted" },
  { id: ProcedureTypes.NEGOTIATED, label: "Negotiated" },
  { id: ProcedureTypes.DIRECT_AWARD, label: "Direct award" },
  { id: ProcedureTypes.COMPETITIVE_DIALOGUE, label: "Competitive dialogue" },
  { id: ProcedureTypes.INNOVATION_PARTNERSHIP, label: "Innovation partnership" },
  { id: ProcedureTypes.OTHER, label: "Other" },
  { id: ProcedureTypes.UNKNOWN, label: "Unknown" },
];
export const ProcedureTypeFilterOptions: { id: ProcedureType | "all"; label: string }[] = [{ id: "all", label: "All procedures" }, ...ProcedureTypeFormOptions];

export const ContractTypeFormOptions: { id: ContractType; label: string }[] = [
  { id: ContractTypes.SUPPLIES, label: "Supplies" },
  { id: ContractTypes.SERVICES, label: "Services" },
  { id: ContractTypes.WORKS, label: "Works" },
  { id: ContractTypes.STUDIES, label: "Studies & technical services" },
  { id: ContractTypes.MIXED, label: "Mixed" },
  { id: ContractTypes.OTHER, label: "Other" },
  { id: ContractTypes.UNKNOWN, label: "Unknown" },
];
export const ContractTypeFilterOptions: { id: ContractType | "all"; label: string }[] = [{ id: "all", label: "All contract types" }, ...ContractTypeFormOptions];

export const SourceCodeOptions: { id: string; label: string }[] = [
  { id: "KIMDIS", label: "KIMDIS" },
  { id: "ESIDIS_SERVICES", label: "ESIDIS Services" },
  { id: "ESIDIS_WORKS", label: "ESIDIS Public Works" },
  { id: "CONSULTATIONS", label: "Consultations" },
  { id: "CPV", label: "CPV Service" },
  { id: "TECH_SPECS", label: "Tech Specs" },
];
