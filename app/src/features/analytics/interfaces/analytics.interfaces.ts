export const AnalyticsMetrics = { COUNT: "count", VALUE: "value" } as const;
export type AnalyticsMetric = (typeof AnalyticsMetrics)[keyof typeof AnalyticsMetrics];

/** Query params accepted by GET /analytics/* (api AnalyticsQuerySchema). */
export interface AnalyticsQuery {
  months?: number;
  project_id?: string;
  cpv?: string[];
  region?: string[];
  level?: 2 | 3 | 5 | 8;
  limit?: number;
}

export interface AnalyticsOverview {
  months: number;
  contracts: number;
  total_value: number | null;
  average_value: number | null;
  median_value: number | null;
  distinct_authorities: number;
  distinct_suppliers: number;
  active_opportunities: number;
  active_estimated_value: number | null;
  upcoming_opportunities: number;
  open_consultations: number;
  sampled: boolean;
}

export interface AnalyticsCpvRow {
  cpv_prefix: string;
  cpv_code: string | null;
  label: string;
  competitions: number;
  total_value: number | null;
  average_value: number | null;
  median_value: number | null;
}

export interface AnalyticsAuthorityRow {
  authority: { id: string; name: string; authority_type: string | null; region_code: string | null };
  procurements: number;
  total_spending: number | null;
  average_procurement: number | null;
  most_common_category: string | null;
}

export interface AnalyticsSupplierRow {
  supplier: { id: string; name: string };
  contracts_won: number;
  total_contract_value: number | null;
  average_contract: number | null;
  categories: string[];
  authorities_count: number;
}

export interface AnalyticsTrendRow {
  period: string;
  competitions: number;
  total_value: number | null;
  average_value: number | null;
}
