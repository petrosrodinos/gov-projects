import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { useOrganizationStore } from "@/stores/organization";
import {
  addProjectFilter,
  createProject,
  deleteProject,
  deleteProjectFilter,
  explainProjectMatch,
  getProject,
  getProjectAnalyticsAuthorities,
  getProjectAnalyticsCpv,
  getProjectAnalyticsOverview,
  getProjectAnalyticsSuppliers,
  getProjectAnalyticsTrends,
  getProjectConsultations,
  getProjectMatches,
  getProjects,
  rematchProject,
  suggestProject,
  updateProject,
  updateProjectFilter,
  updateProjectMatch,
} from "../services/projects.services";
import type { ProjectAnalyticsQuery, ProjectConsultationsQuery, ProjectMatchesQuery } from "../interfaces/projects.interfaces";

export const useGetProjects = (params?: { status?: string; search?: string }) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["projects", orgId, params], queryFn: () => getProjects(params), enabled: !!orgId });
};

export const useGetProject = (id: string | undefined) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["project", orgId, id], queryFn: () => getProject(id!), enabled: !!orgId && !!id });
};

const invalidateProjects = (queryClient: ReturnType<typeof useQueryClient>) => {
  queryClient.invalidateQueries({ queryKey: ["projects"] });
  queryClient.invalidateQueries({ queryKey: ["project"] });
  queryClient.invalidateQueries({ queryKey: ["dashboard"] });
};

export const useCreateProject = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createProject,
    onSuccess: (p) => {
      invalidateProjects(queryClient);
      toast({ title: "Project created", description: `${p.name} — matching runs in the background.`, duration: 3000 });
    },
    onError: (error: Error) => toast({ title: "Could not create project", description: error.message, variant: "error" }),
  });
};

export const useUpdateProject = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateProject,
    onSuccess: () => {
      invalidateProjects(queryClient);
      toast({ title: "Project saved", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not save project", description: error.message, variant: "error" }),
  });
};

export const useDeleteProject = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteProject,
    onSuccess: () => {
      invalidateProjects(queryClient);
      toast({ title: "Project deleted", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not delete project", description: error.message, variant: "error" }),
  });
};

export const useAddProjectFilter = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: addProjectFilter,
    onSuccess: () => {
      invalidateProjects(queryClient);
      toast({ title: "Filter added", description: "Re-matching in the background.", duration: 2500 });
    },
    onError: (error: Error) => toast({ title: "Could not add filter", description: error.message, variant: "error" }),
  });
};

export const useUpdateProjectFilter = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateProjectFilter,
    onSuccess: () => {
      invalidateProjects(queryClient);
      toast({ title: "Filter saved", description: "Re-matching in the background.", duration: 2500 });
    },
    onError: (error: Error) => toast({ title: "Could not save filter", description: error.message, variant: "error" }),
  });
};

export const useDeleteProjectFilter = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteProjectFilter,
    onSuccess: () => {
      invalidateProjects(queryClient);
      toast({ title: "Filter removed", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not remove filter", description: error.message, variant: "error" }),
  });
};

export const useRematchProject = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: rematchProject,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project-matches"] });
      toast({ title: "Matching started", description: "New matches will appear shortly.", duration: 2500 });
    },
    onError: (error: Error) => toast({ title: "Could not start matching", description: error.message, variant: "error" }),
  });
};

export const useGetProjectMatches = (id: string | undefined, query: ProjectMatchesQuery) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["project-matches", orgId, id, query], queryFn: () => getProjectMatches(id!, query), enabled: !!orgId && !!id, placeholderData: keepPreviousData });
};

export const useUpdateProjectMatch = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateProjectMatch,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project-matches"] });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      toast({ title: "Match updated", duration: 1500 });
    },
    onError: (error: Error) => toast({ title: "Could not update match", description: error.message, variant: "error" }),
  });
};

export const useExplainProjectMatch = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: explainProjectMatch,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project-matches"] });
      queryClient.invalidateQueries({ queryKey: ["opportunity"] });
      toast({ title: "AI match explanation ready", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not explain match", description: error.message, variant: "error" }),
  });
};

export const useGetProjectConsultations = (projectId: string | undefined, query: ProjectConsultationsQuery) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["project-consultations", orgId, projectId, query], queryFn: () => getProjectConsultations(projectId!, query), enabled: !!orgId && !!projectId, placeholderData: keepPreviousData });
};

const ANALYTICS_STALE = 5 * 60_000;

export const useGetProjectAnalytics = (projectId: string | undefined, query: ProjectAnalyticsQuery) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  const enabled = !!orgId && !!projectId;
  const base = ["project-analytics", orgId, projectId, query] as const;
  const overview = useQuery({ queryKey: [...base, "overview"], queryFn: () => getProjectAnalyticsOverview(projectId!, query), enabled, staleTime: ANALYTICS_STALE });
  const cpv = useQuery({ queryKey: [...base, "cpv"], queryFn: () => getProjectAnalyticsCpv(projectId!, { ...query, limit: 10 }), enabled, staleTime: ANALYTICS_STALE });
  const authorities = useQuery({ queryKey: [...base, "authorities"], queryFn: () => getProjectAnalyticsAuthorities(projectId!, { ...query, limit: 10 }), enabled, staleTime: ANALYTICS_STALE });
  const suppliers = useQuery({ queryKey: [...base, "suppliers"], queryFn: () => getProjectAnalyticsSuppliers(projectId!, { ...query, limit: 10 }), enabled, staleTime: ANALYTICS_STALE });
  const trends = useQuery({ queryKey: [...base, "trends"], queryFn: () => getProjectAnalyticsTrends(projectId!, query), enabled, staleTime: ANALYTICS_STALE });
  return { overview, cpv, authorities, suppliers, trends };
};

export const useSuggestProject = () =>
  useMutation({
    mutationFn: suggestProject,
    onError: (error: Error) => toast({ title: "AI suggestion failed", description: error.message, variant: "error" }),
  });
