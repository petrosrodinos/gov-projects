import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useOrganizationStore } from "@/stores/organization";
import { getConsultation, getConsultations } from "../services/consultations.services";
import type { ConsultationQuery } from "../interfaces/consultations.interfaces";

export const useGetConsultations = (query: ConsultationQuery) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["consultations", orgId, query], queryFn: () => getConsultations(query), enabled: !!orgId, placeholderData: keepPreviousData });
};

export const useGetConsultation = (id: string | undefined) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["consultation", orgId, id], queryFn: () => getConsultation(id!), enabled: !!orgId && !!id });
};
