import type { Paginated } from "@/features/procurement/interfaces/procurement.interfaces";

export interface GlobalSearchResults {
  query: string;
  results: {
    opportunities?: { id: string; title: string; status: string; submission_deadline: string | null; estimated_value: number | null }[];
    consultations?: { id: string; title: string; status: string; comment_deadline: string | null }[];
    contracts?: { id: string; title: string; contract_value: number | null; signed_date: string | null }[];
    awards?: { id: string; title: string; award_value: number | null; award_date: string | null }[];
    authorities?: { id: string; name: string; authority_type: string | null }[];
    suppliers?: { id: string; name: string }[];
    cpvs?: { code: string; description_el: string; description_en: string | null }[];
    documents?: { id: string; name: string; opportunity_id: string | null; consultation_id: string | null }[];
    projects?: { id: string; name: string; status: string }[];
  };
}

export interface AiSearchResponse {
  interpretation: string;
  structured_query: { scope: "opportunities" | "consultations" | "historical"; intent: string; params: Record<string, string> };
  model: string;
  generated_by_ai: true;
  /** Shape depends on `kind` (see api search.service execute()); narrowed by the consumer. */
  results: { kind: "opportunities" | "consultations" | "contracts" | "statistics" | "competitors" | "authorities"; data: unknown; pagination?: Paginated<unknown>["pagination"] };
}
