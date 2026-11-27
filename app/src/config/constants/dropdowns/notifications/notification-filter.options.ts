import { NotificationTypeFormOptions } from "@/config/constants/dropdowns/notifications/notification-form.options";

export const NotificationReadFilterOptions: { id: "unread" | "all"; label: string }[] = [
  { id: "unread", label: "Unread" },
  { id: "all", label: "All" },
];

export const NotificationTypeFilterOptions: { id: string; label: string }[] = [{ id: "all", label: "All types" }, ...NotificationTypeFormOptions];
