import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { useOrganizationStore } from "@/stores/organization";
import { generateConsultationCommentSummary, getConsultation, getConsultationCommentSummary, getConsultationComments, getConsultations, updateConsultationTracking } from "../services/consultations.services";
import type { ConsultationQuery } from "../interfaces/consultations.interfaces";
import type { Language } from "@/features/user/interfaces/user.interface";

export const useGetConsultations = (query: ConsultationQuery) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["consultations", orgId, query], queryFn: () => getConsultations(query), enabled: !!orgId, placeholderData: keepPreviousData });
};

export const useGetConsultation = (id: string | undefined) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["consultation", orgId, id], queryFn: () => getConsultation(id!), enabled: !!orgId && !!id });
};

export const useGetConsultationComments = (id: string | undefined, page: number) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["consultation-comments", orgId, id, page], queryFn: () => getConsultationComments(id!, page), enabled: !!orgId && !!id, placeholderData: keepPreviousData, staleTime: 60_000 });
};

/** The shared summary in one language (each language is generated and stored separately). */
export const useGetConsultationCommentSummary = (id: string | undefined, language: Language) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["consultation-comment-summary", orgId, id, language], queryFn: () => getConsultationCommentSummary(id!, language), enabled: !!orgId && !!id, staleTime: 60_000 });
};

/** Generates the shared summary. The server refuses unless the public comment count changed, so errors are expected and re-sync the button state. */
export const useGenerateConsultationCommentSummary = (id: string | undefined, language: Language) => {
  const queryClient = useQueryClient();
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useMutation({
    mutationFn: () => generateConsultationCommentSummary(id!, language),
    onSuccess: (status) => {
      queryClient.setQueryData(["consultation-comment-summary", orgId, id, language], status);
      toast({ title: "Summary generated", description: "It is now visible to everyone who opens this consultation.", duration: 3000 });
    },
    onError: (error: Error) => {
      queryClient.invalidateQueries({ queryKey: ["consultation-comment-summary", orgId, id] });
      toast({ title: "Summary not generated", description: error.message, variant: "error" });
    },
  });
};

/** Save / unsave a consultation: the same tracking (and the same toast copy) as saving an opportunity. */
export const useUpdateConsultationTracking = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateConsultationTracking,
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["consultations"] });
      queryClient.invalidateQueries({ queryKey: ["consultation"] });
      toast({ title: vars.is_saved ? "Consultation saved" : "Removed from saved", duration: 1800 });
    },
    onError: (error: Error) => toast({ title: "Could not update consultation", description: error.message, variant: "error" }),
  });
};
