import type { Paginated, ProjectRef } from "@/features/procurement/interfaces/procurement.interfaces";

export interface NotificationItemRef {
  id: string;
  label: string;
  meta?: string;
  kind?: "opportunity" | "consultation";
}

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string | null;
  /** `url` = in-app path for system notifications (e.g. AI limit alerts). */
  data: { items?: NotificationItemRef[]; task_id?: string; saved_search_id?: string; url?: string };
  project_id: string | null;
  opportunity_id: string | null;
  group_count: number;
  read_at: string | null;
  emailed_at: string | null;
  created_at: string;
  updated_at: string;
  project: ProjectRef | null;
}

export type NotificationPage = Paginated<AppNotification>;

export interface NotificationQuery {
  page?: number;
  limit?: number;
  unread?: boolean;
  type?: string;
  project_id?: string;
}

export interface NotificationRule {
  id: string;
  name: string;
  project_id: string | null;
  events: string[];
  min_score: number | null;
  min_budget: number | null;
  deadline_within_days: number | null;
  channels: string[];
  enabled: boolean;
  project?: { id: string; name: string } | null;
}

export type NotificationRuleDto = Omit<NotificationRule, "id" | "project" | "project_id" | "min_score" | "min_budget" | "deadline_within_days"> & {
  project_id?: string;
  /** `null` clears a threshold on update. */
  min_score?: number | null;
  min_budget?: number | null;
  deadline_within_days?: number | null;
};
