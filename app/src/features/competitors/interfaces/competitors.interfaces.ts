import type { ProcurementStatus } from "@/features/procurement/interfaces/procurement.interfaces";

export interface NamedRef {
  id: string;
  name: string;
}

/** GET /competitors query (api CompetitorQuerySchema). */
export interface CompetitorQuery {
  months?: number;
  project_id?: string;
  opportunity_id?: string;
  cpv?: string[];
  region?: string[];
  limit?: number;
}

export interface CompetitorWin {
  id: string;
  type: "contract" | "award";
  title: string;
  value: number;
  date: string | null;
  authority: string | null;
}

export interface TopCompetitor {
  supplier: NamedRef;
  awards: number;
  total_value: number | null;
  average_value: number | null;
  relevant_cpvs: string[];
  relevant_authorities: (NamedRef & { count: number })[];
  recent_wins: CompetitorWin[];
}

export interface TopCompetitorsResult {
  months: number;
  scope: { cpv_prefixes: string[]; regions: string[] };
  records_analyzed: number;
  suppliers: TopCompetitor[];
}

export interface SupplierContract {
  id: string;
  reference_number: string;
  title: string;
  contract_value: number | null;
  signed_date: string | null;
  cpv_codes: string[];
  official_url: string | null;
  authority: NamedRef | null;
}

export interface SupplierAward {
  id: string;
  reference_number: string;
  title: string;
  award_value: number | null;
  award_date: string | null;
  cpv_codes: string[];
  official_url: string | null;
  authority: NamedRef | null;
}

/** GET /suppliers/:id — public contracting data only (no VAT number). */
export interface SupplierProfile {
  id: string;
  name: string;
  country_code: string;
  nuts_code: string | null;
  created_at: string;
  stats: { contracts: number; total_contract_value: number | null; average_contract: number | null; awards: number; total_award_value: number | null };
  top_authorities: (NamedRef & { count: number })[];
  recent_contracts: SupplierContract[];
  recent_awards: SupplierAward[];
}

export interface AuthorityOpportunity {
  id: string;
  title: string;
  status: ProcurementStatus;
  estimated_value: number | null;
  submission_deadline: string | null;
  cpv_codes: string[];
}

export interface AuthorityContract {
  id: string;
  reference_number: string;
  title: string;
  contract_value: number | null;
  signed_date: string | null;
  cpv_codes: string[];
  official_url: string | null;
  suppliers: NamedRef[];
}

/** GET /authorities/:id */
export interface AuthorityProfile {
  id: string;
  name: string;
  authority_type: string | null;
  activity: string | null;
  region_code: string | null;
  nuts_code: string | null;
  city: string | null;
  postal_code: string | null;
  stats: { contracts: number; total_spending: number | null; average_procurement: number | null; upcoming_requests: number; active_tenders: number };
  active_opportunities: AuthorityOpportunity[];
  recent_contracts: AuthorityContract[];
}
