import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { useOrganizationStore } from "@/stores/organization";
import {
  createNotificationRule,
  deleteNotificationRule,
  getNotificationRules,
  getNotifications,
  getUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationRule,
} from "../services/notifications.services";
import type { NotificationQuery } from "../interfaces/notifications.interfaces";

export const useGetNotifications = (query: NotificationQuery) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["notifications", orgId, query], queryFn: () => getNotifications(query), enabled: !!orgId });
};

export const useUnreadCount = () => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["notifications", orgId, "unread"], queryFn: getUnreadCount, enabled: !!orgId, refetchInterval: 60_000 });
};

export const useMarkNotificationRead = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
    onError: (error: Error) => toast({ title: "Could not update notification", description: error.message, variant: "error" }),
  });
};

export const useMarkAllNotificationsRead = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      toast({ title: "All notifications marked as read", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not update notifications", description: error.message, variant: "error" }),
  });
};

export const useGetNotificationRules = (projectId?: string) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["notification-rules", orgId, projectId], queryFn: () => getNotificationRules(projectId), enabled: !!orgId });
};

export const useCreateNotificationRule = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createNotificationRule,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notification-rules"] });
      toast({ title: "Notification rule created", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not create rule", description: error.message, variant: "error" }),
  });
};

export const useUpdateNotificationRule = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateNotificationRule,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notification-rules"] });
      toast({ title: "Notification rule updated", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not update rule", description: error.message, variant: "error" }),
  });
};

export const useDeleteNotificationRule = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteNotificationRule,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notification-rules"] });
      toast({ title: "Notification rule deleted", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not delete rule", description: error.message, variant: "error" }),
  });
};
