import type { ProcurementStatus, UserRef } from "@/features/procurement/interfaces/procurement.interfaces";

export const TaskStatuses = { TODO: "TODO", IN_PROGRESS: "IN_PROGRESS", DONE: "DONE", CANCELLED: "CANCELLED" } as const;
export type TaskStatus = (typeof TaskStatuses)[keyof typeof TaskStatuses];

export const TaskPriorities = { LOW: "LOW", MEDIUM: "MEDIUM", HIGH: "HIGH", URGENT: "URGENT" } as const;
export type TaskPriority = (typeof TaskPriorities)[keyof typeof TaskPriorities];

export interface Task {
  id: string;
  organization_id: string;
  opportunity_id: string | null;
  title: string;
  description: string | null;
  owner_id: string | null;
  created_by_id: string;
  due_date: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  owner: UserRef | null;
  created_by?: UserRef;
  opportunity: { id: string; title: string; status?: ProcurementStatus; submission_deadline?: string | null } | null;
}

/** GET /tasks query (api TaskQuerySchema). */
export interface TaskQuery {
  page?: number;
  limit?: number;
  status?: TaskStatus[];
  opportunity_id?: string;
  owner_id?: string;
  mine?: boolean;
  overdue?: boolean;
  order_by?: "due_date" | "created_at" | "priority";
}

export interface CreateTaskDto {
  title: string;
  description?: string;
  opportunity_id?: string;
  owner_id?: string | null;
  /** ISO date (yyyy-MM-dd) or null. */
  due_date?: string | null;
  priority?: TaskPriority;
  status?: TaskStatus;
}

export type UpdateTaskDto = Partial<CreateTaskDto>;
