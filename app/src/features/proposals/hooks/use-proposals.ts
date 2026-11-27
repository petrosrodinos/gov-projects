import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { useOrganizationStore } from "@/stores/organization";
import {
  deleteProposal,
  deleteProposalAttachment,
  exportProposal,
  getProposal,
  getProposalAttachmentUrl,
  getProposals,
  regenerateProposalSection,
  saveProposalVersion,
  updateProposal,
  uploadProposalAttachment,
} from "../services/proposals.services";
import type { ProposalsQuery } from "../interfaces/proposals.interfaces";

const invalidate = (queryClient: ReturnType<typeof useQueryClient>) => {
  queryClient.invalidateQueries({ queryKey: ["proposals"] });
  queryClient.invalidateQueries({ queryKey: ["proposal"] });
};

export const useGetProposals = (query: ProposalsQuery) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["proposals", orgId, query], queryFn: () => getProposals(query), enabled: !!orgId, placeholderData: keepPreviousData });
};

export const useGetProposal = (id: string | undefined, version?: number) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["proposal", orgId, id, version ?? "current"], queryFn: () => getProposal(id!, version), enabled: !!orgId && !!id, placeholderData: keepPreviousData });
};

export const useUpdateProposal = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateProposal,
    onSuccess: () => {
      invalidate(queryClient);
      toast({ title: "Proposal updated", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not update proposal", description: error.message, variant: "error" }),
  });
};

export const useDeleteProposal = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteProposal,
    onSuccess: () => {
      invalidate(queryClient);
      toast({ title: "Proposal deleted", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not delete proposal", description: error.message, variant: "error" }),
  });
};

export const useSaveProposalVersion = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveProposalVersion,
    onSuccess: (p) => {
      invalidate(queryClient);
      toast({ title: `Version ${p.current_version} saved`, duration: 2500 });
    },
    onError: (error: Error) => toast({ title: "Could not save version", description: error.message, variant: "error" }),
  });
};

export const useRegenerateProposalSection = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: regenerateProposalSection,
    onSuccess: (section) => {
      // The regenerated section is a local draft until a version is saved; refresh list metadata only.
      queryClient.invalidateQueries({ queryKey: ["proposals"] });
      toast({ title: `${section.title} regenerated`, description: "Review the draft, then save a version to keep it.", duration: 3500 });
    },
    onError: (error: Error) => toast({ title: "Regeneration failed", description: error.message, variant: "error" }),
  });
};

export const useExportProposal = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: exportProposal,
    onSuccess: (file) => {
      queryClient.invalidateQueries({ queryKey: ["proposals"] });
      toast({ title: "Export ready", description: file.filename, duration: 2500 });
    },
    onError: (error: Error) => toast({ title: "Export failed", description: error.message, variant: "error" }),
  });
};

export const useUploadProposalAttachment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: uploadProposalAttachment,
    onSuccess: (a) => {
      invalidate(queryClient);
      toast({ title: "Attachment uploaded", description: a.filename, duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Upload failed", description: error.message, variant: "error" }),
  });
};

export const useGetProposalAttachmentUrl = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: getProposalAttachmentUrl,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["proposal"] });
      toast({ title: "Download link created", description: "The link is valid for 15 minutes.", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Download failed", description: error.message, variant: "error" }),
  });
};

export const useDeleteProposalAttachment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteProposalAttachment,
    onSuccess: () => {
      invalidate(queryClient);
      toast({ title: "Attachment deleted", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not delete attachment", description: error.message, variant: "error" }),
  });
};
