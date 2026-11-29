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

// ───────────────────────────── Market network ─────────────────────────────

export const NetworkViews = { FLOW: "flow", RELATIONSHIPS: "relationships", ECOSYSTEMS: "ecosystems" } as const;
export type NetworkView = (typeof NetworkViews)[keyof typeof NetworkViews];

/** What colours the lines: plain value, or one of the relationship signals. */
export const NetworkSignalKeys = {
  VOLUME: "volume",
  CONCENTRATION: "concentration",
  SINGLE_BID: "single_bid",
  DIRECT_AWARD: "direct_award",
  OVER_ESTIMATE: "over_estimate",
  PAID_RATIO: "paid_ratio",
} as const;
export type NetworkSignalKey = (typeof NetworkSignalKeys)[keyof typeof NetworkSignalKeys];

export const NetworkMeasures = { VALUE: "value", PAID: "paid" } as const;
export type NetworkMeasure = (typeof NetworkMeasures)[keyof typeof NetworkMeasures];

export const NetworkNodeColors = { ECOSYSTEM: "ecosystem", KIND: "kind" } as const;
export type NetworkNodeColor = (typeof NetworkNodeColors)[keyof typeof NetworkNodeColors];

/** Query params accepted by GET /analytics/network/* (api NetworkQuerySchema). */
export interface NetworkQuery {
  months?: number;
  project_id?: string;
  cpv?: string[];
  region?: string[];
  authority_type?: string;
  min_value?: number;
  measure?: NetworkMeasure;
  /** Keep only the N largest buyers and N largest suppliers. */
  top?: number;
}

export interface NetworkEgoQuery extends NetworkQuery {
  focus?: string;
  expand?: string[];
}

export interface NetworkSignals {
  concentration: number | null;
  single_bid: number | null;
  direct_award: number | null;
  over_estimate: number | null;
  paid_ratio: number | null;
}

/** [index into `periods`, amount] for each non-empty time bucket. */
export type NetworkTimeline = [number, number][];

export interface NetworkFlowNode {
  id: string;
  label: string;
  kind: "authority_type" | "cpv" | "supplier" | "other";
  column: 0 | 1 | 2;
  total: number;
  key: string | null;
  is_competitor: boolean;
  is_self: boolean;
}

export interface NetworkFlowLink {
  source: string;
  target: string;
  value: number;
  contracts: number;
  signals: NetworkSignals;
  timeline: NetworkTimeline;
}

export interface NetworkFlow {
  periods: string[];
  nodes: NetworkFlowNode[];
  links: NetworkFlowLink[];
}

export interface NetworkNode {
  id: string;
  kind: "authority" | "supplier";
  name: string;
  region_code: string | null;
  authority_type: string | null;
  total: number;
  contracts: number;
  is_competitor: boolean;
  is_self: boolean;
  timeline: NetworkTimeline;
  depth?: number;
  cluster?: number | null;
}

export interface NetworkEdge {
  source: string;
  target: string;
  value: number;
  contracts: number;
  signals: NetworkSignals;
  timeline: NetworkTimeline;
}

export interface NetworkRelationships {
  periods: string[];
  focus: string | null;
  nodes: NetworkNode[];
  edges: NetworkEdge[];
}

export interface NetworkCluster {
  index: number;
  label: string;
  cpv_division: string | null;
  region_code: string | null;
  buyers: number;
  suppliers: number;
  internal_value: number;
  inside_share: number;
}

export interface NetworkEcosystems {
  periods: string[];
  nodes: NetworkNode[];
  edges: NetworkEdge[];
  clusters: NetworkCluster[];
}

export interface NetworkPartner {
  id: string;
  kind: "authority" | "supplier";
  name: string;
  value: number;
  share: number;
  contracts: number;
  is_competitor: boolean;
  is_self: boolean;
}

export interface NetworkNodeDetail {
  node: NetworkNode;
  stats: { partners: number; top_share: number | null; single_bid: number | null; direct_award: number | null; over_estimate: number | null; paid_ratio: number | null };
  partners: NetworkPartner[];
}

export interface NetworkInsights {
  summary: { value: number; contracts: number; buyers: number; suppliers: number; single_bid: number | null; direct_award: number | null; sampled: boolean };
  open_buyers: { authority: { id: string; name: string }; value: number; contracts: number; top_share: number; single_bid: number | null }[];
  concentrated: { authority: { id: string; name: string }; supplier: { id: string; name: string; is_competitor: boolean }; share: number; value: number; contracts: number }[];
}

export interface AnalyticsTrendRow {
  period: string;
  competitions: number;
  total_value: number | null;
  average_value: number | null;
}
