import type { ConsultationStatus, DocumentTextStatus, Paginated, ProcurementStatus } from "@/features/procurement/interfaces/procurement.interfaces";

export type { Paginated };

/** GET /consultations query (api ConsultationQuerySchema). */
export interface ConsultationQuery {
  page?: number;
  limit?: number;
  q?: string;
  status?: string[];
  cpv?: string[];
  authority_id?: string[];
  published_from?: string;
  published_to?: string;
  project_id?: string;
  order_by?: "published_at" | "deadline";
}

export interface ConsultationListItem {
  id: string;
  reference_number: string | null;
  title: string;
  status: ConsultationStatus;
  authority_name: string | null;
  published_at: string | null;
  comment_deadline: string | null;
  cpv_codes: string[];
  estimated_value: number | null;
  official_url: string | null;
  source_code: string;
  retrieved_at: string;
  opportunity_id: string | null;
  authority: { id: string; name: string } | null;
}

export interface ConsultationDetail extends Omit<ConsultationListItem, "authority"> {
  description: string | null;
  consultation_type: string | null;
  source_record_id: string;
  source_updated_at: string | null;
  authority: { id: string; name: string; authority_type: string | null; region_code: string | null; city: string | null } | null;
  documents: { id: string; name: string; document_type: string | null; source_url: string; published_at: string | null; text_status: DocumentTextStatus }[];
  opportunity: { id: string; title: string; status: ProcurementStatus; submission_deadline: string | null } | null;
  source_records: { source_record_id: string; source_url: string | null; retrieved_at: string; source: { code: string; name: string } }[];
  cpvs: { code: string; description_el: string; description_en: string | null }[];
}
