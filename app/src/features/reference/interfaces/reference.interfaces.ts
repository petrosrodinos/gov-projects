import type { CpvItem, SourceHealth } from "@/features/procurement/interfaces/procurement.interfaces";

export type { CpvItem };

export interface CpvDetail extends CpvItem {
  ancestors: CpvItem[];
  children: CpvItem[];
}

export interface AuthorityOption {
  id: string;
  name: string;
  authority_type: string | null;
  region_code: string | null;
  city: string | null;
}

export interface SupplierOption {
  id: string;
  name: string;
  nuts_code: string | null;
}

export interface SupplierStats {
  id: string;
  contracts: number;
  total_value: number;
  average_contract: number | null;
  awards: number;
  last_signed: string | null;
  /** Two-digit CPV divisions of this supplier's contracts and awards. */
  cpv_divisions: string[];
}

export interface AuthorityTypeOption {
  value: string;
  count: number;
}

export interface SourceStatus {
  code: string;
  name: string;
  description: string | null;
  integration_method: string;
  health: SourceHealth;
  last_success_at: string | null;
  last_failure_at: string | null;
  avg_response_ms: number | null;
  error_rate: number;
  records_retrieved: number;
  enabled: boolean;
  base_url: string;
}

export interface TechSpecsResult {
  available: boolean;
  reason: string | null;
  items: { name: string; description: string | null; cpv: string | null; cpvDescription: string | null; year: string | null; version: string | null }[];
  officialUrl: string;
}
