import axiosInstance, { apiErrorMessage } from "@/config/api/axios";
import { ApiRoutes } from "@/config/api/routes";
import type { NotificationPage, NotificationQuery, NotificationRule, NotificationRuleDto } from "../interfaces/notifications.interfaces";

export const getNotifications = async (query: NotificationQuery): Promise<NotificationPage> => {
  try {
    return (await axiosInstance.get(ApiRoutes.notifications.prefix, { params: query })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load notifications."));
  }
};

export const getUnreadCount = async (): Promise<{ count: number }> => {
  try {
    return (await axiosInstance.get(ApiRoutes.notifications.unreadCount)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load notifications."));
  }
};

export const markNotificationRead = async (id: string) => {
  try {
    return (await axiosInstance.post(ApiRoutes.notifications.read(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to update notification."));
  }
};

export const markAllNotificationsRead = async () => {
  try {
    return (await axiosInstance.post(ApiRoutes.notifications.readAll)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to update notifications."));
  }
};

export const getNotificationRules = async (projectId?: string): Promise<NotificationRule[]> => {
  try {
    return (await axiosInstance.get(ApiRoutes.notificationRules.prefix, { params: projectId ? { project_id: projectId } : {} })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load notification rules."));
  }
};

export const createNotificationRule = async (data: NotificationRuleDto): Promise<NotificationRule> => {
  try {
    return (await axiosInstance.post(ApiRoutes.notificationRules.prefix, data)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to create notification rule."));
  }
};

export const updateNotificationRule = async ({ id, ...data }: Partial<NotificationRuleDto> & { id: string }): Promise<NotificationRule> => {
  try {
    return (await axiosInstance.patch(ApiRoutes.notificationRules.detail(id), data)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to update notification rule."));
  }
};

export const deleteNotificationRule = async (id: string) => {
  try {
    return (await axiosInstance.delete(ApiRoutes.notificationRules.detail(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to delete notification rule."));
  }
};
