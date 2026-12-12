import type { ConsultationStatus, DocumentTextStatus, Paginated, ProcurementStatus } from "@/features/procurement/interfaces/procurement.interfaces";
import type { Language } from "@/features/user/interfaces/user.interface";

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
  /** Only consultations the organization saved. */
  saved?: boolean;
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
  /** The organization's own state for this consultation (same tracking as opportunities); null when never saved. */
  tracking: { is_saved: boolean } | null;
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

/** A public comment on a consultation, copied from the official portal (no contact details). */
export interface ConsultationComment {
  id: string;
  author_name: string | null;
  title: string | null;
  body: string;
  posted_at: string | null;
}

/** GET /consultations/:id/comments */
export interface ConsultationCommentsPage extends Paginated<ConsultationComment> {
  synced_at: string | null;
  /** The portal could not be reached; the list shows what was copied earlier. */
  source_unavailable: boolean;
}

export type CommentSummaryBlockReason = "NO_COMMENTS" | "TOO_FEW_COMMENTS" | "UP_TO_DATE" | "COOLDOWN" | "IN_PROGRESS";

/** GET/POST /consultations/:id/comment-summary: the shared AI summary and whether a new one may be generated. */
export interface ConsultationCommentSummaryStatus {
  /** Language of this summary: each language has its own stored summary and generation rules. */
  language: Language;
  summary: { summary: string; key_points: string[]; comment_count: number; model: string; generated_at: string } | null;
  /** Public comments known at the last sync. */
  comment_count: number;
  can_generate: boolean;
  reason: CommentSummaryBlockReason | null;
  reason_message: string | null;
  min_comments: number;
  retry_after: string | null;
}
