import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { useOrganizationStore } from "@/stores/organization";
import { aiSearch, globalSearch } from "../services/search.services";

export const useGlobalSearch = (q: string) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["global-search", orgId, q], queryFn: () => globalSearch(q), enabled: !!orgId && q.trim().length >= 2, placeholderData: keepPreviousData });
};

export const useAiSearch = () =>
  useMutation({
    mutationFn: aiSearch,
    onSuccess: () => toast({ title: "AI search complete", duration: 1500 }),
    onError: (error: Error) => toast({ title: "AI search failed", description: error.message, variant: "error" }),
  });
