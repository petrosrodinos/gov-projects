import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { useOrganizationStore } from "@/stores/organization";
import { createSavedSearch, deleteSavedSearch, getSavedSearches, runSavedSearch, updateSavedSearch } from "../services/saved-searches.services";

export const useGetSavedSearches = (projectId?: string) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["saved-searches", orgId, projectId], queryFn: () => getSavedSearches(projectId), enabled: !!orgId });
};

const invalidate = (qc: ReturnType<typeof useQueryClient>) => {
  qc.invalidateQueries({ queryKey: ["saved-searches"] });
  qc.invalidateQueries({ queryKey: ["project"] });
};

export const useCreateSavedSearch = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createSavedSearch,
    onSuccess: (s) => {
      invalidate(qc);
      toast({ title: "Search saved", description: s.name, duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not save search", description: error.message, variant: "error" }),
  });
};

export const useUpdateSavedSearch = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateSavedSearch,
    onSuccess: () => {
      invalidate(qc);
      toast({ title: "Saved search updated", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not update saved search", description: error.message, variant: "error" }),
  });
};

export const useDeleteSavedSearch = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteSavedSearch,
    onSuccess: () => {
      invalidate(qc);
      toast({ title: "Saved search deleted", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not delete saved search", description: error.message, variant: "error" }),
  });
};

export const useRunSavedSearch = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: runSavedSearch,
    onSuccess: (res) => {
      invalidate(qc);
      toast({ title: `${res.pagination.total} result${res.pagination.total === 1 ? "" : "s"}`, description: res.search.name, duration: 2500 });
    },
    onError: (error: Error) => toast({ title: "Could not run saved search", description: error.message, variant: "error" }),
  });
};
