import type { ContractType, ProcedureType, ProcurementStatus } from "@/features/procurement/interfaces/procurement.interfaces";

export const CompetitionDatasets = { AWARDS: "awards", CONTRACTS: "contracts", PAYMENTS: "payments" } as const;
export type CompetitionDataset = (typeof CompetitionDatasets)[keyof typeof CompetitionDatasets];

export const StatsDatasets = { CONTRACTS: "contracts", AWARDS: "awards" } as const;
export type StatsDataset = (typeof StatsDatasets)[keyof typeof StatsDatasets];

export const HistoricalSorts = { DATE_DESC: "date_desc", DATE_ASC: "date_asc", VALUE_DESC: "value_desc", VALUE_ASC: "value_asc" } as const;
export type HistoricalSort = (typeof HistoricalSorts)[keyof typeof HistoricalSorts];

/** UI filter state (mirrors URL search params, so saved searches can deep-link). */
export interface HistoricalFilters {
  q?: string;
  cpv: string[];
  region: string[];
  authority_id?: string;
  authority_name?: string;
  supplier_id?: string;
  supplier_name?: string;
  min_value?: number;
  max_value?: number;
  date_from?: string;
  date_to?: string;
  procedure_type: ProcedureType[];
  project_id?: string;
}

/** Query params accepted by GET /historical/* (api market-query.schema.ts). */
export interface HistoricalQuery {
  page?: number;
  limit?: number;
  q?: string;
  cpv?: string[];
  authority_id?: string[];
  supplier_id?: string;
  region?: string[];
  min_value?: number;
  max_value?: number;
  date_from?: string;
  date_to?: string;
  procedure_type?: ProcedureType[];
  contract_type?: ContractType[];
  project_id?: string;
  /** Only awards / contracts the organization saved. */
  saved?: boolean;
  order_by?: "date" | "value";
  order_direction?: "asc" | "desc";
}

export interface HistoricalStatsQuery extends HistoricalQuery {
  dataset?: StatsDataset;
}

export interface NamedRef {
  id: string;
  name: string;
}

interface HistoricalRecordBase {
  id: string;
  reference_number: string;
  title: string;
  procedure_type: ProcedureType;
  contract_type: ContractType;
  cpv_codes: string[];
  region_code: string | null;
  official_url: string | null;
  opportunity_id: string | null;
  retrieved_at: string;
  source_code: string;
  authority: NamedRef | null;
  suppliers: NamedRef[];
  /** Whether the organization saved this record. */
  is_saved: boolean;
}

export interface ContractListItem extends HistoricalRecordBase {
  contract_value: number | null;
  contract_value_with_vat: number | null;
  estimated_value: number | null;
  signed_date: string | null;
  start_date: string | null;
  end_date: string | null;
  bids_submitted: number | null;
}

export interface AwardListItem extends HistoricalRecordBase {
  award_value: number | null;
  award_value_with_vat: number | null;
  budget: number | null;
  award_date: string | null;
  document_url: string | null;
}

export interface PaymentListItem {
  id: string;
  reference_number: string;
  title: string;
  amount: number | null;
  amount_with_vat: number | null;
  payment_date: string | null;
  contract_reference: string | null;
  award_reference: string | null;
  cpv_codes: string[];
  official_url: string | null;
  retrieved_at: string;
  source_code: string;
  authority: NamedRef | null;
  supplier: NamedRef | null;
}

export interface SourceRecordRef {
  source_record_id: string;
  source_url: string | null;
  retrieved_at: string;
  dataset: string;
  source: { code: string; name: string };
}

export interface AuthorityFull {
  id: string;
  name: string;
  authority_type: string | null;
  activity: string | null;
  vat_number: string | null;
  region_code: string | null;
  city: string | null;
  postal_code: string | null;
}

interface DetailExtras {
  authority: AuthorityFull | null;
  opportunity: { id: string; title: string; status: ProcurementStatus } | null;
  source_records: SourceRecordRef[];
  nuts_code: string | null;
  related_references: string[];
  cancelled: boolean;
  created_at: string;
  updated_at: string;
}

export interface ContractDetail extends Omit<ContractListItem, "authority">, DetailExtras {
  contract_number: string | null;
  notice_reference: string | null;
  payments: { id: string; reference_number: string; amount: number | null; payment_date: string | null; official_url: string | null }[];
}

export interface AwardDetail extends Omit<AwardListItem, "authority">, DetailExtras {}

export interface HistoricalStats {
  dataset: StatsDataset;
  count: number;
  sampled: boolean;
  total_value: number | null;
  average: number | null;
  median: number | null;
  p25: number | null;
  p75: number | null;
  minimum: number | null;
  maximum: number | null;
  budget_vs_final: { records_with_budget: number; median_ratio: number | null; below_budget: number; above_budget: number };
  award_rate: { tenders: number; awarded: number; rate: number | null; partial: boolean; awards_from: string | null };
  distinct_authorities: number;
  top_suppliers: { id: string; name: string; wins: number; total: number }[];
  timeline: { period: string; count: number; total: number }[];
  generated_at: string;
}
