import axiosInstance, { apiErrorMessage } from "@/config/api/axios";
import { ApiRoutes } from "@/config/api/routes";
import type { ConsultationDetail, ConsultationListItem, ConsultationQuery, Paginated } from "../interfaces/consultations.interfaces";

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
