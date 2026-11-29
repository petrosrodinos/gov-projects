import axiosInstance, { apiErrorMessage } from "@/config/api/axios";
import { ApiRoutes } from "@/config/api/routes";
import type {
  ActivityEntry,
  BidAnalysis,
  BidDecisionDto,
  CreateCommentDto,
  CreateProposalForOpportunityDto,
  DocumentAnalysis,
  DocumentAnswer,
  EspdGuidance,
  OpportunityAnalysis,
  OpportunityComment,
  OpportunityDetail,
  OpportunityDocument,
  OpportunityHistory,
  OpportunityListItem,
  OpportunityQuery,
  OpportunitySummary,
  OpportunityTracking,
  Paginated,
  PriceAnalysis,
  PriceOverrideDto,
  Requirements,
  UpdateTrackingDto,
} from "../interfaces/opportunities.interfaces";

/** AI calls can take a while (document extraction + model call). */
const AI_TIMEOUT = 120_000;

/** Serializes arrays as CSV and drops empty values (backend `csv()` parser). */
export const toQueryParams = (query: object): Record<string, string | number | boolean> =>
  Object.fromEntries(
    Object.entries(query)
      .filter(([, v]) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0))
      .map(([k, v]) => [k, Array.isArray(v) ? v.join(",") : (v as string | number | boolean)]),
  );

export const getOpportunities = async (query: OpportunityQuery): Promise<Paginated<OpportunityListItem>> => {
  try {
    return (await axiosInstance.get(ApiRoutes.opportunities.prefix, { params: toQueryParams(query) })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load opportunities."));
  }
};

export const getOpportunity = async (id: string): Promise<OpportunityDetail> => {
  try {
    return (await axiosInstance.get(ApiRoutes.opportunities.detail(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load opportunity."));
  }
};

export const getOpportunityHistory = async (id: string, months?: number): Promise<OpportunityHistory> => {
  try {
    return (await axiosInstance.get(ApiRoutes.opportunities.history(id), { params: months !== undefined ? { months } : {} })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load comparable competitions."));
  }
};

export const getOpportunityActivity = async (id: string): Promise<ActivityEntry[]> => {
  try {
    return (await axiosInstance.get(ApiRoutes.opportunities.activity(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load activity."));
  }
};

export const updateOpportunityTracking = async ({ id, ...data }: UpdateTrackingDto & { id: string }): Promise<OpportunityTracking> => {
  try {
    return (await axiosInstance.patch(ApiRoutes.opportunities.tracking(id), data)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to update opportunity."));
  }
};

export const recordBidDecision = async ({ id, ...data }: BidDecisionDto & { id: string }): Promise<OpportunityTracking> => {
  try {
    return (await axiosInstance.post(ApiRoutes.opportunities.decision(id), data)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to record decision."));
  }
};

export const runOpportunitySummary = async ({ id, force }: { id: string; force?: boolean }): Promise<OpportunityAnalysis<OpportunitySummary>> => {
  try {
    return (await axiosInstance.post(ApiRoutes.opportunities.analysis(id, "summary"), { force }, { timeout: AI_TIMEOUT })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to generate the AI summary."));
  }
};

export const runOpportunityRequirements = async ({ id, force }: { id: string; force?: boolean }): Promise<OpportunityAnalysis<Requirements>> => {
  try {
    return (await axiosInstance.post(ApiRoutes.opportunities.analysis(id, "requirements"), { force }, { timeout: AI_TIMEOUT })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to extract requirements."));
  }
};

export const getOpportunityEspd = async (id: string): Promise<EspdGuidance> => {
  try {
    return (await axiosInstance.get(ApiRoutes.opportunities.espd(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load ESPD guidance."));
  }
};

export const getBidAnalyses = async (id: string): Promise<BidAnalysis[]> => {
  try {
    return (await axiosInstance.get(ApiRoutes.opportunities.bidAnalyses(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load bid analyses."));
  }
};

export const createBidAnalysis = async ({ id, project_id }: { id: string; project_id?: string }): Promise<BidAnalysis> => {
  try {
    return (await axiosInstance.post(ApiRoutes.opportunities.bidAnalysis(id), project_id ? { project_id } : {}, { timeout: AI_TIMEOUT })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Bid analysis failed."));
  }
};

export const getPriceAnalyses = async (id: string): Promise<PriceAnalysis[]> => {
  try {
    return (await axiosInstance.get(ApiRoutes.opportunities.priceAnalyses(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load price analyses."));
  }
};

export const createPriceAnalysis = async (id: string): Promise<PriceAnalysis> => {
  try {
    return (await axiosInstance.post(ApiRoutes.opportunities.priceAnalysis(id), {}, { timeout: AI_TIMEOUT })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Price recommendation failed."));
  }
};

export const overridePrice = async ({ analysisId, ...data }: PriceOverrideDto & { analysisId: string }): Promise<PriceAnalysis> => {
  try {
    return (await axiosInstance.patch(ApiRoutes.priceAnalyses.override(analysisId), data)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to save your price."));
  }
};

export const getOpportunityDocuments = async (id: string): Promise<OpportunityDocument[]> => {
  try {
    return (await axiosInstance.get(ApiRoutes.opportunities.documents(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load documents."));
  }
};

export const extractDocumentText = async (documentId: string): Promise<{ status: string }> => {
  try {
    return (await axiosInstance.post(ApiRoutes.documents.extract(documentId))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to queue text extraction."));
  }
};

export const analyzeDocument = async ({ documentId, force }: { documentId: string; force?: boolean }): Promise<DocumentAnalysis> => {
  try {
    return (await axiosInstance.post(ApiRoutes.documents.analyze(documentId), { force }, { timeout: AI_TIMEOUT })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Document analysis failed."));
  }
};

export const askOpportunityDocuments = async ({ id, question, document_id }: { id: string; question: string; document_id?: string }): Promise<DocumentAnswer> => {
  try {
    return (await axiosInstance.post(ApiRoutes.opportunities.askDocuments(id), { question, ...(document_id && { document_id }) }, { timeout: AI_TIMEOUT })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Could not answer the question."));
  }
};

export const getOpportunityComments = async (id: string): Promise<OpportunityComment[]> => {
  try {
    return (await axiosInstance.get(ApiRoutes.opportunities.comments(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load comments."));
  }
};

export const createOpportunityComment = async ({ id, ...data }: CreateCommentDto & { id: string }): Promise<OpportunityComment> => {
  try {
    return (await axiosInstance.post(ApiRoutes.opportunities.comments(id), data)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to post comment."));
  }
};

export const deleteOpportunityComment = async (commentId: string) => {
  try {
    return (await axiosInstance.delete(ApiRoutes.comments.detail(commentId))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to delete comment."));
  }
};

export const createProposalForOpportunity = async (data: CreateProposalForOpportunityDto): Promise<{ id: string; title: string }> => {
  try {
    return (await axiosInstance.post(ApiRoutes.proposals.prefix, data, { timeout: data.generate ? 180_000 : undefined })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to create the proposal."));
  }
};
