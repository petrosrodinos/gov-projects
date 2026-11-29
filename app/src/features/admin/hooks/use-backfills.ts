import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { BackfillStatuses, type BackfillAction, type BackfillDaysQuery } from "../interfaces/backfill.interfaces";
import { createBackfill, deleteBackfill, getBackfill, getBackfillCoverage, getBackfillDays, getBackfillMonthly, getBackfills, runBackfillAction, updateBackfill } from "../services/backfill.services";

const Keys = { runs: "admin-backfills", coverage: "admin-backfill-coverage" } as const;

export const useGetBackfills = (page = 1) => useQuery({ queryKey: [Keys.runs, "list", page], queryFn: () => getBackfills(page), placeholderData: keepPreviousData, refetchInterval: 8_000 });

/** Polls quickly while the run is executing so progress feels live, slowly otherwise. */
export const useGetBackfill = (id: string | null) =>
  useQuery({
    queryKey: [Keys.runs, "detail", id],
    queryFn: () => getBackfill(id!),
    enabled: !!id,
    refetchInterval: (query) => (query.state.data?.status === BackfillStatuses.RUNNING ? 3_000 : 15_000),
  });

export const useGetBackfillDays = (id: string | null, query: BackfillDaysQuery) =>
  useQuery({ queryKey: [Keys.runs, "days", id, query], queryFn: () => getBackfillDays(id!, query), enabled: !!id, placeholderData: keepPreviousData, refetchInterval: 10_000 });

export const useGetBackfillCoverage = () => useQuery({ queryKey: [Keys.coverage], queryFn: getBackfillCoverage, refetchInterval: 30_000 });

export const useGetBackfillMonthly = (dataset: string | null, months = 24) => useQuery({ queryKey: [Keys.coverage, "monthly", dataset, months], queryFn: () => getBackfillMonthly(dataset!, months), enabled: !!dataset });

const useInvalidateBackfills = () => {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: [Keys.runs] });
    queryClient.invalidateQueries({ queryKey: [Keys.coverage] });
  };
};

export const useCreateBackfill = () => {
  const invalidate = useInvalidateBackfills();
  return useMutation({
    mutationFn: createBackfill,
    onSuccess: () => {
      invalidate();
      toast({ title: "Backfill created", description: "Review it and press Start when ready.", duration: 3000 });
    },
    onError: (error: Error) => toast({ title: "Could not create backfill", description: error.message, variant: "error" }),
  });
};

export const useUpdateBackfill = () => {
  const invalidate = useInvalidateBackfills();
  return useMutation({
    mutationFn: updateBackfill,
    onSuccess: () => {
      invalidate();
      toast({ title: "Backfill updated", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not update backfill", description: error.message, variant: "error" }),
  });
};

const ACTION_TOAST: Record<BackfillAction, string> = {
  start: "Backfill started",
  pause: "Backfill paused",
  cancel: "Backfill cancelled",
  "retry-failed": "Failed days will be retried on resume",
};

export const useBackfillAction = () => {
  const invalidate = useInvalidateBackfills();
  return useMutation({
    mutationFn: runBackfillAction,
    onSuccess: (_run, variables) => {
      invalidate();
      toast({ title: ACTION_TOAST[variables.action], duration: 2500 });
    },
    onError: (error: Error) => toast({ title: "Action failed", description: error.message, variant: "error" }),
  });
};

export const useDeleteBackfill = () => {
  const invalidate = useInvalidateBackfills();
  return useMutation({
    mutationFn: deleteBackfill,
    onSuccess: () => {
      invalidate();
      toast({ title: "Backfill deleted", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not delete backfill", description: error.message, variant: "error" }),
  });
};
