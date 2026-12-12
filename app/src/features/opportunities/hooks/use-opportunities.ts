import { keepPreviousData, useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { useOrganizationStore } from "@/stores/organization";
import {
  analyzeDocument,
  askOpportunityDocuments,
  createBidAnalysis,
  createOpportunityComment,
  createPriceAnalysis,
  createProposalForOpportunity,
  deleteOpportunityComment,
  extractDocumentText,
  getBidAnalyses,
  getDocumentFile,
  getExternalPreview,
  getOpportunities,
  getOpportunity,
  getOpportunityActivity,
  getOpportunityComments,
  getOpportunityDocuments,
  getOpportunityEspd,
  getOpportunityHistory,
  getPriceAnalyses,
  overridePrice,
  recordBidDecision,
  runOpportunityRequirements,
  runOpportunitySummary,
  updateOpportunityTracking,
} from "../services/opportunities.services";
import type { OpportunityDocument, OpportunityQuery } from "../interfaces/opportunities.interfaces";
import type { Language } from "@/features/user/interfaces/user.interface";
import { useUserLanguage } from "@/hooks/use-ai-language";

/** Mutation keys shared between the detail rail and tabs (pending state survives navigation). */
export const OpportunityMutationKeys = {
  bidAnalysis: (id: string) => ["create-bid-analysis", id],
  priceAnalysis: (id: string) => ["create-price-analysis", id],
  summary: (id: string) => ["opportunity-summary", id],
  requirements: (id: string) => ["opportunity-requirements", id],
};

const useOrgId = () => useOrganizationStore((s) => s.organizationId);

type QC = ReturnType<typeof useQueryClient>;
const invalidateOpportunity = (qc: QC) => {
  qc.invalidateQueries({ queryKey: ["opportunities"] });
  qc.invalidateQueries({ queryKey: ["opportunity"] });
};

// ── Queries ────────────────────────────────────────────────────────────────

export const useGetOpportunities = (query: OpportunityQuery) => {
  const orgId = useOrgId();
  return useQuery({ queryKey: ["opportunities", orgId, query], queryFn: () => getOpportunities(query), enabled: !!orgId, placeholderData: keepPreviousData });
};

export const useGetOpportunity = (id: string | undefined) => {
  const orgId = useOrgId();
  return useQuery({ queryKey: ["opportunity", orgId, id], queryFn: () => getOpportunity(id!), enabled: !!orgId && !!id });
};

export const useGetOpportunityHistory = (id: string | undefined, months?: number) => {
  const orgId = useOrgId();
  return useQuery({ queryKey: ["opportunity-history", orgId, id, months], queryFn: () => getOpportunityHistory(id!, months), enabled: !!orgId && !!id, staleTime: 5 * 60_000 });
};

export const useGetOpportunityActivity = (id: string | undefined) => {
  const orgId = useOrgId();
  return useQuery({ queryKey: ["opportunity-activity", orgId, id], queryFn: () => getOpportunityActivity(id!), enabled: !!orgId && !!id });
};

export const useGetOpportunityEspd = (id: string | undefined) => {
  const orgId = useOrgId();
  return useQuery({ queryKey: ["opportunity-espd", orgId, id], queryFn: () => getOpportunityEspd(id!), enabled: !!orgId && !!id });
};

export const useGetBidAnalyses = (id: string | undefined) => {
  const orgId = useOrgId();
  return useQuery({ queryKey: ["bid-analyses", orgId, id], queryFn: () => getBidAnalyses(id!), enabled: !!orgId && !!id });
};

export const useGetPriceAnalyses = (id: string | undefined) => {
  const orgId = useOrgId();
  return useQuery({ queryKey: ["price-analyses", orgId, id], queryFn: () => getPriceAnalyses(id!), enabled: !!orgId && !!id });
};

const isProcessing = (docs: OpportunityDocument[] | undefined, watch: Set<string>) => !!docs?.some((d) => d.text_status === "PROCESSING" || (watch.has(d.id) && d.text_status === "PENDING"));

/** Documents list; polls while extraction of a watched document is pending/processing. */
export const useGetOpportunityDocuments = (id: string | undefined, watch: Set<string> = new Set()) => {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["opportunity-documents", orgId, id],
    queryFn: () => getOpportunityDocuments(id!),
    enabled: !!orgId && !!id,
    refetchInterval: (q) => (isProcessing(q.state.data, watch) ? 4000 : false),
  });
};

export const useGetOpportunityComments = (id: string | undefined) => {
  const orgId = useOrgId();
  return useQuery({ queryKey: ["opportunity-comments", orgId, id], queryFn: () => getOpportunityComments(id!), enabled: !!orgId && !!id });
};

/** Number of in-flight mutations for a key (e.g. a bid analysis started from another view). */
export const useIsOpportunityMutating = (key: string[]) => useIsMutating({ mutationKey: key }) > 0;

// ── Mutations ──────────────────────────────────────────────────────────────

export const useUpdateOpportunityTracking = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateOpportunityTracking,
    onSuccess: (_, vars) => {
      invalidateOpportunity(qc);
      qc.invalidateQueries({ queryKey: ["opportunity-activity"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      const title = vars.is_saved !== undefined ? (vars.is_saved ? "Opportunity saved" : "Removed from saved") : vars.assignee_id !== undefined ? (vars.assignee_id ? "Assignee updated" : "Unassigned") : "Workflow status updated";
      toast({ title, duration: 1800 });
    },
    onError: (error: Error) => toast({ title: "Could not update opportunity", description: error.message, variant: "error" }),
  });
};

export const useRecordBidDecision = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: recordBidDecision,
    onSuccess: () => {
      invalidateOpportunity(qc);
      qc.invalidateQueries({ queryKey: ["opportunity-activity"] });
      toast({ title: "Team decision recorded", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not record decision", description: error.message, variant: "error" }),
  });
};

/** Reads (or generates) the summary in the given language; quick actions without a picker use the user's language. */
export const useRunOpportunitySummary = (id: string) => {
  const qc = useQueryClient();
  const userLanguage = useUserLanguage();
  return useMutation({
    mutationKey: OpportunityMutationKeys.summary(id),
    mutationFn: ({ force, language }: { force?: boolean; language?: Language } = {}) => runOpportunitySummary({ id, force, language: language ?? userLanguage }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["opportunity"] });
      toast({ title: "AI summary ready", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not summarize", description: error.message, variant: "error" }),
  });
};

export const useRunOpportunityRequirements = (id: string) => {
  const qc = useQueryClient();
  const userLanguage = useUserLanguage();
  return useMutation({
    mutationKey: OpportunityMutationKeys.requirements(id),
    mutationFn: ({ force, language }: { force?: boolean; language?: Language } = {}) => runOpportunityRequirements({ id, force, language: language ?? userLanguage }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["opportunity"] });
      qc.invalidateQueries({ queryKey: ["opportunity-espd"] });
      qc.invalidateQueries({ queryKey: ["opportunity-documents"] });
      toast({ title: "Requirements extracted", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not extract requirements", description: error.message, variant: "error" }),
  });
};

export const useCreateBidAnalysis = (id: string) => {
  const qc = useQueryClient();
  const userLanguage = useUserLanguage();
  return useMutation({
    mutationKey: OpportunityMutationKeys.bidAnalysis(id),
    mutationFn: ({ projectId, language }: { projectId?: string; language?: Language } = {}) => createBidAnalysis({ id, project_id: projectId, language: language ?? userLanguage }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["bid-analyses"] });
      qc.invalidateQueries({ queryKey: ["opportunity"] });
      qc.invalidateQueries({ queryKey: ["opportunity-activity"] });
      toast({ title: "Bid analysis ready", description: `AI suggests ${res.decision.replace("_", " ").toLowerCase()} · score ${res.score}/100`, duration: 3000 });
    },
    onError: (error: Error) => toast({ title: "Bid analysis failed", description: error.message, variant: "error" }),
  });
};

export const useCreatePriceAnalysis = (id: string) => {
  const qc = useQueryClient();
  const userLanguage = useUserLanguage();
  return useMutation({
    mutationKey: OpportunityMutationKeys.priceAnalysis(id),
    mutationFn: (language?: Language) => createPriceAnalysis({ id, language: language ?? userLanguage }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["price-analyses"] });
      qc.invalidateQueries({ queryKey: ["opportunity"] });
      qc.invalidateQueries({ queryKey: ["opportunity-activity"] });
      toast({ title: "Price analysis ready", duration: 2500 });
    },
    onError: (error: Error) => toast({ title: "Price recommendation failed", description: error.message, variant: "error" }),
  });
};

export const useOverridePrice = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: overridePrice,
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["price-analyses"] });
      qc.invalidateQueries({ queryKey: ["opportunity"] });
      toast({ title: res.override_price === null ? "Your price cleared" : "Your price saved", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not save your price", description: error.message, variant: "error" }),
  });
};

export const useExtractDocumentText = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: extractDocumentText,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["opportunity-documents"] });
      toast({ title: "Text extraction queued", description: "The document is being processed in the background.", duration: 2500 });
    },
    onError: (error: Error) => toast({ title: "Could not extract text", description: error.message, variant: "error" }),
  });
};

export const useAnalyzeDocument = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: analyzeDocument,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["opportunity-documents"] });
      toast({ title: "Document analysis ready", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Document analysis failed", description: error.message, variant: "error" }),
  });
};

export const useAskOpportunityDocuments = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: askOpportunityDocuments,
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["opportunity-documents"] });
      toast({ title: res.generated_by_ai ? "Answer ready" : "No document text available", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not answer", description: error.message, variant: "error" }),
  });
};

export const useCreateOpportunityComment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createOpportunityComment,
    onSuccess: (c) => {
      qc.invalidateQueries({ queryKey: ["opportunity-comments"] });
      qc.invalidateQueries({ queryKey: ["opportunity"] });
      toast({ title: c.kind === "NOTE" ? "Note added" : "Comment posted", duration: 1800 });
    },
    onError: (error: Error) => toast({ title: "Could not post", description: error.message, variant: "error" }),
  });
};

export const useDeleteOpportunityComment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteOpportunityComment,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["opportunity-comments"] });
      qc.invalidateQueries({ queryKey: ["opportunity"] });
      toast({ title: "Comment deleted", duration: 1800 });
    },
    onError: (error: Error) => toast({ title: "Could not delete comment", description: error.message, variant: "error" }),
  });
};

export const useCreateProposalForOpportunity = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createProposalForOpportunity,
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["proposals"] });
      qc.invalidateQueries({ queryKey: ["opportunity"] });
      toast({ title: vars.generate ? "AI proposal draft created" : "Proposal created", description: vars.generate ? "Review every generated section before submission." : undefined, duration: 3000 });
    },
    onError: (error: Error) => toast({ title: "Could not create proposal", description: error.message, variant: "error" }),
  });
};

/** Fetches the proxied official file (auth headers required, so not a plain link). */
export const useGetDocumentFile = (documentId: string | undefined) => {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["document-file", orgId, documentId],
    queryFn: () => getDocumentFile(documentId!),
    enabled: !!orgId && !!documentId,
    staleTime: 5 * 60_000,
    gcTime: 60_000,
    retry: false,
  });
};

/** Fetches an official-portal URL through the preview proxy (`null` = it's a web page). */
export const useGetExternalPreview = (url: string | null) => {
  const orgId = useOrgId();
  return useQuery({
    queryKey: ["external-preview", orgId, url],
    queryFn: () => getExternalPreview(url!),
    enabled: !!orgId && !!url,
    staleTime: 5 * 60_000,
    gcTime: 60_000,
    retry: false,
  });
};
