import axios from "axios";
import axiosInstance, { apiErrorMessage } from "@/config/api/axios";
import { ApiRoutes } from "@/config/api/routes";
import type { Paginated } from "@/features/procurement/interfaces/procurement.interfaces";
import { serializeQuery } from "@/features/historical/utils/historical-query.utils";
import type {
  ProposalAttachment,
  ProposalDetail,
  ProposalExportFile,
  ProposalExportFormat,
  ProposalListItem,
  ProposalSection,
  ProposalsQuery,
  SaveProposalVersionDto,
  UpdateProposalDto,
} from "../interfaces/proposals.interfaces";
import type { Language } from "@/features/user/interfaces/user.interface";

const STORAGE_UNAVAILABLE = "File storage is not configured on this server, so attachments are unavailable. Ask your administrator to enable it.";
const isStatus = (error: unknown, status: number) => axios.isAxiosError(error) && error.response?.status === status;

export const getProposals = async (query: ProposalsQuery): Promise<Paginated<ProposalListItem>> => {
  try {
    return (await axiosInstance.get(ApiRoutes.proposals.prefix, { params: serializeQuery(query) })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load proposals."));
  }
};

export const getProposal = async (id: string, version?: number): Promise<ProposalDetail> => {
  try {
    return (await axiosInstance.get(ApiRoutes.proposals.detail(id), { params: version ? { version } : {} })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Proposal not found."));
  }
};

export const updateProposal = async ({ id, data }: { id: string; data: UpdateProposalDto }): Promise<ProposalListItem> => {
  try {
    return (await axiosInstance.patch(ApiRoutes.proposals.detail(id), data)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Could not update the proposal."));
  }
};

export const deleteProposal = async (id: string): Promise<{ success: boolean }> => {
  try {
    return (await axiosInstance.delete(ApiRoutes.proposals.detail(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Could not delete the proposal."));
  }
};

export const saveProposalVersion = async ({ id, data }: { id: string; data: SaveProposalVersionDto }): Promise<ProposalDetail> => {
  try {
    return (await axiosInstance.post(ApiRoutes.proposals.versions(id), data)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Could not save the new version."));
  }
};

export const regenerateProposalSection = async ({ id, key, instructions, language }: { id: string; key: string; instructions?: string; language: Language }): Promise<ProposalSection> => {
  try {
    return (await axiosInstance.post(ApiRoutes.proposals.regenerate(id, key), { language, ...(instructions && { instructions }) })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "AI could not regenerate this section. Please try again."));
  }
};

const filenameFrom = (header: string | undefined, fallback: string) => {
  if (!header) return fallback;
  const encoded = header.match(/filename\*=UTF-8''([^;]+)/i);
  if (encoded) {
    try {
      return decodeURIComponent(encoded[1]);
    } catch {
      return fallback;
    }
  }
  return header.match(/filename="?([^";]+)"?/i)?.[1] ?? fallback;
};

export const exportProposal = async ({ id, format, version }: { id: string; format: ProposalExportFormat; version?: number }): Promise<ProposalExportFile> => {
  try {
    const response = await axiosInstance.get(ApiRoutes.proposals.export(id), { params: { format, ...(version ? { version } : {}) }, responseType: "blob" });
    return { blob: response.data as Blob, filename: filenameFrom(response.headers["content-disposition"] as string | undefined, `proposal.${format === "markdown" ? "md" : format}`) };
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Export failed. Please try again."));
  }
};

export const uploadProposalAttachment = async ({ id, file }: { id: string; file: File }): Promise<ProposalAttachment> => {
  try {
    const form = new FormData();
    form.append("file", file);
    return (await axiosInstance.post(ApiRoutes.proposals.attachments(id), form, { headers: { "Content-Type": "multipart/form-data" } })).data;
  } catch (error) {
    if (isStatus(error, 503)) throw new Error(STORAGE_UNAVAILABLE);
    throw new Error(apiErrorMessage(error, "Upload failed. Please try again."));
  }
};

export const getProposalAttachmentUrl = async ({ id, attachmentId }: { id: string; attachmentId: string }): Promise<{ url: string }> => {
  try {
    return (await axiosInstance.get(ApiRoutes.proposals.attachmentUrl(id, attachmentId))).data;
  } catch (error) {
    if (isStatus(error, 503)) throw new Error(STORAGE_UNAVAILABLE);
    throw new Error(apiErrorMessage(error, "Could not create a download link."));
  }
};

export const deleteProposalAttachment = async ({ id, attachmentId }: { id: string; attachmentId: string }): Promise<{ success: boolean }> => {
  try {
    return (await axiosInstance.delete(ApiRoutes.proposals.attachment(id, attachmentId))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Could not delete the attachment."));
  }
};
