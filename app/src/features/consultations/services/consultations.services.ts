import axiosInstance, { apiErrorMessage } from "@/config/api/axios";
import { ApiRoutes } from "@/config/api/routes";
import type { ConsultationCommentsPage, ConsultationCommentSummaryStatus, ConsultationDetail, ConsultationListItem, ConsultationQuery, Paginated } from "../interfaces/consultations.interfaces";
import type { Language } from "@/features/user/interfaces/user.interface";

const toParams = (query: ConsultationQuery) =>
  Object.fromEntries(
    Object.entries(query)
      .filter(([, v]) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0))
      .map(([k, v]) => [k, Array.isArray(v) ? v.join(",") : v]),
  );

export const getConsultations = async (query: ConsultationQuery): Promise<Paginated<ConsultationListItem>> => {
  try {
    return (await axiosInstance.get(ApiRoutes.consultations.prefix, { params: toParams(query) })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load consultations."));
  }
};

export const getConsultation = async (id: string): Promise<ConsultationDetail> => {
  try {
    return (await axiosInstance.get(ApiRoutes.consultations.detail(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load consultation."));
  }
};

export const updateConsultationTracking = async ({ id, is_saved }: { id: string; is_saved: boolean }): Promise<{ is_saved: boolean }> => {
  try {
    return (await axiosInstance.patch(ApiRoutes.consultations.tracking(id), { is_saved })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to update consultation."));
  }
};

export const getConsultationComments = async (id: string, page: number, limit = 10): Promise<ConsultationCommentsPage> => {
  try {
    return (await axiosInstance.get(ApiRoutes.consultations.comments(id), { params: { page, limit } })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load comments."));
  }
};

export const getConsultationCommentSummary = async (id: string, language: Language): Promise<ConsultationCommentSummaryStatus> => {
  try {
    return (await axiosInstance.get(ApiRoutes.consultations.commentSummary(id), { params: { language } })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load the comment summary."));
  }
};

export const generateConsultationCommentSummary = async (id: string, language: Language): Promise<ConsultationCommentSummaryStatus> => {
  try {
    return (await axiosInstance.post(ApiRoutes.consultations.commentSummary(id), { language })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Could not generate the summary."));
  }
};
