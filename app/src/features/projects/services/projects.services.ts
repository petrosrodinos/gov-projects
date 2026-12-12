import axiosInstance, { apiErrorMessage } from "@/config/api/axios";
import { ApiRoutes } from "@/config/api/routes";
import type { Paginated } from "@/features/procurement/interfaces/procurement.interfaces";
import type {
  AnalyticsAuthorityRow,
  AnalyticsCpvRow,
  AnalyticsOverview,
  AnalyticsSupplierRow,
  AnalyticsTrendRow,
  CreateProjectDto,
  Project,
  ProjectAnalyticsQuery,
  ProjectConsultation,
  ProjectConsultationsQuery,
  ProjectDetail,
  ProjectFilter,
  ProjectFilterInput,
  ProjectMatch,
  ProjectMatchesQuery,
  ProjectSuggestion,
  ProjectSuggestionCurrent,
  UpdateProjectDto,
} from "../interfaces/projects.interfaces";
import type { Language } from "@/features/user/interfaces/user.interface";

export const getProjects = async (params?: { status?: string; search?: string }): Promise<Project[]> => {
  try {
    return (await axiosInstance.get(ApiRoutes.projects.prefix, { params })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load projects."));
  }
};

export const getProject = async (id: string): Promise<ProjectDetail> => {
  try {
    return (await axiosInstance.get(ApiRoutes.projects.detail(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load project."));
  }
};

export const createProject = async (data: CreateProjectDto): Promise<ProjectDetail> => {
  try {
    return (await axiosInstance.post(ApiRoutes.projects.prefix, data)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to create project."));
  }
};

export const updateProject = async ({ id, ...data }: UpdateProjectDto & { id: string }): Promise<Project> => {
  try {
    return (await axiosInstance.patch(ApiRoutes.projects.detail(id), data)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to update project."));
  }
};

export const deleteProject = async (id: string) => {
  try {
    return (await axiosInstance.delete(ApiRoutes.projects.detail(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to delete project."));
  }
};

export const addProjectFilter = async ({ projectId, ...data }: ProjectFilterInput & { projectId: string }): Promise<ProjectFilter> => {
  try {
    return (await axiosInstance.post(ApiRoutes.projects.filters(projectId), data)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to add filter."));
  }
};

export const updateProjectFilter = async ({ projectId, filterId, ...data }: Partial<ProjectFilterInput> & { projectId: string; filterId: string }): Promise<ProjectFilter> => {
  try {
    return (await axiosInstance.patch(ApiRoutes.projects.filter(projectId, filterId), data)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to update filter."));
  }
};

export const deleteProjectFilter = async ({ projectId, filterId }: { projectId: string; filterId: string }) => {
  try {
    return (await axiosInstance.delete(ApiRoutes.projects.filter(projectId, filterId))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to delete filter."));
  }
};

export const rematchProject = async (id: string) => {
  try {
    return (await axiosInstance.post(ApiRoutes.projects.rematch(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to start matching."));
  }
};

export const getProjectMatches = async (id: string, query: ProjectMatchesQuery): Promise<Paginated<ProjectMatch>> => {
  try {
    return (await axiosInstance.get(ApiRoutes.projects.matches(id), { params: query })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load matches."));
  }
};

export const updateProjectMatch = async ({ projectId, matchId, status }: { projectId: string; matchId: string; status: string }) => {
  try {
    return (await axiosInstance.patch(ApiRoutes.projects.match(projectId, matchId), { status })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to update match."));
  }
};

export const explainProjectMatch = async ({ projectId, matchId, language }: { projectId: string; matchId: string; language: Language }) => {
  try {
    return (await axiosInstance.post(ApiRoutes.projects.explainMatch(projectId, matchId), { language }, { timeout: 90_000 })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to generate match explanation."));
  }
};

export const getProjectConsultations = async (projectId: string, query: ProjectConsultationsQuery): Promise<Paginated<ProjectConsultation>> => {
  try {
    return (await axiosInstance.get(ApiRoutes.consultations.prefix, { params: { ...query, project_id: projectId } })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load consultations."));
  }
};

const analyticsGet = async <T>(url: string, projectId: string, query: ProjectAnalyticsQuery): Promise<T> => {
  try {
    return (await axiosInstance.get(url, { params: { ...query, project_id: projectId } })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load market analytics."));
  }
};

export const getProjectAnalyticsOverview = (projectId: string, query: ProjectAnalyticsQuery) => analyticsGet<AnalyticsOverview>(ApiRoutes.analytics.overview, projectId, query);
export const getProjectAnalyticsCpv = (projectId: string, query: ProjectAnalyticsQuery) => analyticsGet<AnalyticsCpvRow[]>(ApiRoutes.analytics.cpv, projectId, query);
export const getProjectAnalyticsAuthorities = (projectId: string, query: ProjectAnalyticsQuery) => analyticsGet<AnalyticsAuthorityRow[]>(ApiRoutes.analytics.authorities, projectId, query);
export const getProjectAnalyticsSuppliers = (projectId: string, query: ProjectAnalyticsQuery) => analyticsGet<AnalyticsSupplierRow[]>(ApiRoutes.analytics.suppliers, projectId, query);
export const getProjectAnalyticsTrends = (projectId: string, query: ProjectAnalyticsQuery) => analyticsGet<AnalyticsTrendRow[]>(ApiRoutes.analytics.trends, projectId, query);

export const suggestProject = async ({ prompt, current, language }: { prompt: string; current?: ProjectSuggestionCurrent; language: Language }): Promise<ProjectSuggestion> => {
  try {
    return (await axiosInstance.post(ApiRoutes.projects.suggest, { prompt, current, language })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Could not generate the project with AI."));
  }
};
