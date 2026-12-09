import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { SourceHealthFormOptions } from "@/config/constants/dropdowns/procurement/workflow-form.options";
import { getSyncJobTypeLabel } from "@/config/constants/dropdowns/admin/sync-job-type-form.options";
import {
  SyncAlreadyRunningError,
  checkSourceHealth,
  deleteAdminOrganization,
  deleteAdminUser,
  getAdminOrganizations,
  getAdminOverview,
  getAdminSources,
  getAdminUsers,
  getIntegrationErrors,
  getNotificationStats,
  getQueues,
  getSyncJobs,
  getSystemHealth,
  resetSourceCircuit,
  retryFailedJobs,
  triggerSourceSync,
  updateAdminSource,
  updateAdminUser,
} from "../services/admin.services";
import type { AdminListQuery, IntegrationErrorQuery, SyncJobQuery } from "../interfaces/admin.interfaces";

/** Base query keys (mutations invalidate these, never parameterized keys). */
export const AdminQueryKeys = {
  overview: "admin-overview",
  organizations: "admin-organizations",
  users: "admin-users",
  sources: "admin-sources",
  syncJobs: "admin-sync-jobs",
  errors: "admin-integration-errors",
  notifications: "admin-notifications",
  queues: "admin-queues",
  systemHealth: "admin-system-health",
} as const;

const LIVE_INTERVAL = 20_000;

// ── Queries ──────────────────────────────────────────────────────────────────

export const useGetAdminOverview = () => useQuery({ queryKey: [AdminQueryKeys.overview], queryFn: getAdminOverview, refetchInterval: 60_000 });

export const useGetAdminOrganizations = (query: AdminListQuery) =>
  useQuery({ queryKey: [AdminQueryKeys.organizations, query], queryFn: () => getAdminOrganizations(query), placeholderData: keepPreviousData });

export const useGetAdminUsers = (query: AdminListQuery) => useQuery({ queryKey: [AdminQueryKeys.users, query], queryFn: () => getAdminUsers(query), placeholderData: keepPreviousData });

export const useGetAdminSources = () => useQuery({ queryKey: [AdminQueryKeys.sources], queryFn: getAdminSources, refetchInterval: LIVE_INTERVAL });

export const useGetSyncJobs = (query: SyncJobQuery) =>
  useQuery({ queryKey: [AdminQueryKeys.syncJobs, query], queryFn: () => getSyncJobs(query), placeholderData: keepPreviousData, refetchInterval: LIVE_INTERVAL });

export const useGetIntegrationErrors = (query: IntegrationErrorQuery) =>
  useQuery({ queryKey: [AdminQueryKeys.errors, query], queryFn: () => getIntegrationErrors(query), placeholderData: keepPreviousData, refetchInterval: 30_000 });


export const useGetNotificationStats = (days: number) => useQuery({ queryKey: [AdminQueryKeys.notifications, days], queryFn: () => getNotificationStats(days) });

export const useGetQueues = () => useQuery({ queryKey: [AdminQueryKeys.queues], queryFn: getQueues, refetchInterval: 15_000 });

export const useGetSystemHealth = () => useQuery({ queryKey: [AdminQueryKeys.systemHealth], queryFn: getSystemHealth, refetchInterval: 30_000 });

// ── Mutations ────────────────────────────────────────────────────────────────

export const useUpdateAdminUser = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateAdminUser,
    onSuccess: (user) => {
      queryClient.invalidateQueries({ queryKey: [AdminQueryKeys.users] });
      toast({ title: "User updated", description: user.email, duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not update user", description: error.message, variant: "error" }),
  });
};

export const useDeleteAdminUser = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteAdminUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [AdminQueryKeys.users] });
      queryClient.invalidateQueries({ queryKey: [AdminQueryKeys.organizations] });
      queryClient.invalidateQueries({ queryKey: [AdminQueryKeys.overview] });
      toast({ title: "User deleted", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not delete user", description: error.message, variant: "error" }),
  });
};

export const useDeleteAdminOrganization = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteAdminOrganization,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [AdminQueryKeys.organizations] });
      queryClient.invalidateQueries({ queryKey: [AdminQueryKeys.users] });
      queryClient.invalidateQueries({ queryKey: [AdminQueryKeys.overview] });
      toast({ title: "Organization deleted", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not delete organization", description: error.message, variant: "error" }),
  });
};

export const useUpdateAdminSource = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateAdminSource,
    onSuccess: (source) => {
      queryClient.invalidateQueries({ queryKey: [AdminQueryKeys.sources] });
      queryClient.invalidateQueries({ queryKey: [AdminQueryKeys.overview] });
      toast({ title: source.enabled ? "Source enabled" : "Source disabled", description: source.name, duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not update source", description: error.message, variant: "error" }),
  });
};

export const useTriggerSourceSync = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: triggerSourceSync,
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({ queryKey: [AdminQueryKeys.sources] });
      queryClient.invalidateQueries({ queryKey: [AdminQueryKeys.syncJobs] });
      toast({ title: "Synchronization queued", description: `${variables.code} · ${getSyncJobTypeLabel(variables.job_type)}`, duration: 2500 });
    },
    onError: (error: Error) => {
      if (error instanceof SyncAlreadyRunningError) {
        queryClient.invalidateQueries({ queryKey: [AdminQueryKeys.sources] });
        toast({ title: "Sync already running", description: error.message, variant: "warning" });
        return;
      }
      toast({ title: "Could not queue synchronization", description: error.message, variant: "error" });
    },
  });
};

export const useCheckSourceHealth = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: checkSourceHealth,
    onSuccess: (result, code) => {
      queryClient.invalidateQueries({ queryKey: [AdminQueryKeys.sources] });
      queryClient.invalidateQueries({ queryKey: [AdminQueryKeys.overview] });
      if (!result) {
        toast({ title: "Health check unavailable", description: `${code} has no health check adapter.`, variant: "warning" });
        return;
      }
      const ms = result.responseMs !== null ? ` · ${result.responseMs} ms` : "";
      toast({
        title: `${code}: ${getDropdownOptionLabel(SourceHealthFormOptions, result.health)}${ms}`,
        description: result.message ?? undefined,
        variant: result.health === "ONLINE" ? "success" : result.health === "DEGRADED" ? "warning" : "error",
      });
    },
    onError: (error: Error) => toast({ title: "Health check failed", description: error.message, variant: "error" }),
  });
};

export const useResetSourceCircuit = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: resetSourceCircuit,
    onSuccess: (_r, code) => {
      queryClient.invalidateQueries({ queryKey: [AdminQueryKeys.sources] });
      toast({ title: "Circuit breaker reset", description: `${code} requests are allowed again.`, duration: 2500 });
    },
    onError: (error: Error) => toast({ title: "Could not reset circuit breaker", description: error.message, variant: "error" }),
  });
};

export const useRetryFailedJobs = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: retryFailedJobs,
    onSuccess: (result, name) => {
      queryClient.invalidateQueries({ queryKey: [AdminQueryKeys.queues] });
      toast({ title: result.retried ? `Retrying ${result.retried} job${result.retried === 1 ? "" : "s"}` : "No failed jobs to retry", description: name, duration: 2500 });
    },
    onError: (error: Error) => toast({ title: "Could not retry failed jobs", description: error.message, variant: "error" }),
  });
};
