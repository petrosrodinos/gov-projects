import { Routes } from "@/routes/routes";
import { formatMoney } from "@/lib/format";
import { ProcurementStatuses, type OpportunityListItem } from "@/features/procurement/interfaces/procurement.interfaces";

/** Only ACTIVE records with a future deadline are biddable (DESIGN.MD: never present CLOSED/HISTORICAL as biddable). */
export const isBiddable = (item: Pick<OpportunityListItem, "status" | "submission_deadline">) =>
  item.status === ProcurementStatuses.ACTIVE && !!item.submission_deadline && new Date(item.submission_deadline).getTime() > Date.now();

export const opportunityTabUrl = (id: string, tab: string) => `${Routes.opportunities.detail(id)}?tab=${tab}`;

export const budgetSummary = (min?: number, max?: number) => {
  if (min !== undefined && max !== undefined) return `${formatMoney(min, true)} – ${formatMoney(max, true)}`;
  if (min !== undefined) return `≥ ${formatMoney(min, true)}`;
  if (max !== undefined) return `≤ ${formatMoney(max, true)}`;
  return null;
};
