import type { ProcurementStatus, UserRef } from "@/features/procurement/interfaces/procurement.interfaces";
import type { Language } from "@/features/user/interfaces/user.interface";

export const ProposalStatuses = { DRAFT: "DRAFT", IN_REVIEW: "IN_REVIEW", APPROVED: "APPROVED", SUBMITTED: "SUBMITTED", ARCHIVED: "ARCHIVED" } as const;
export type ProposalStatus = (typeof ProposalStatuses)[keyof typeof ProposalStatuses];

/** Statuses in which a proposal can no longer be edited (api proposals.service saveVersion). */
export const READ_ONLY_PROPOSAL_STATUSES: ProposalStatus[] = [ProposalStatuses.SUBMITTED, ProposalStatuses.ARCHIVED];

export const ProposalExportFormats = { MARKDOWN: "markdown", HTML: "html", PDF: "pdf", DOCX: "docx" } as const;
export type ProposalExportFormat = (typeof ProposalExportFormats)[keyof typeof ProposalExportFormats];

export const PRICING_SECTION_KEY = "pricing";

export interface ProposalSection {
  key: string;
  title: string;
  content: string;
  generated_by_ai: boolean;
  approved: boolean;
  model?: string;
  generated_at?: string;
}

export interface ProposalOpportunityRef {
  id: string;
  title: string;
  status: ProcurementStatus;
  submission_deadline: string | null;
  estimated_value: number | null;
}

export interface ProposalListItem {
  id: string;
  organization_id: string;
  opportunity_id: string;
  project_id: string | null;
  title: string;
  status: ProposalStatus;
  /** Language the AI drafts sections in. */
  language: Language;
  current_version: number;
  price: number | null;
  created_at: string;
  updated_at: string;
  created_by: UserRef;
  opportunity: ProposalOpportunityRef;
}

export interface ProposalVersionSummary {
  id: string;
  version: number;
  change_note: string | null;
  price: number | null;
  created_at: string;
  created_by: UserRef;
}

export interface ProposalVersion {
  id: string;
  proposal_id: string;
  version: number;
  sections: ProposalSection[];
  price: number | null;
  change_note: string | null;
  created_by_id: string;
  created_at: string;
}

export interface ProposalAttachment {
  id: string;
  filename: string;
  mimetype: string;
  size: number;
  created_at: string;
}

export interface ProposalDetail extends Omit<ProposalListItem, "opportunity"> {
  opportunity: ProposalOpportunityRef & { reference_number: string | null; official_url: string | null; authority: { name: string } | null };
  versions: ProposalVersionSummary[];
  attachments: ProposalAttachment[];
  version: ProposalVersion;
  disclaimer: string;
}

export interface ProposalsQuery {
  page?: number;
  limit?: number;
  status?: ProposalStatus;
  opportunity_id?: string;
}

export interface UpdateProposalDto {
  title?: string;
  status?: ProposalStatus;
}

export interface SaveProposalVersionDto {
  sections: ProposalSection[];
  price?: number | null;
  change_note?: string;
}

export interface ProposalExportFile {
  blob: Blob;
  filename: string;
}
