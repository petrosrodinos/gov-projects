import type { UserRef } from "@/features/procurement/interfaces/procurement.interfaces";

export interface AuditLog {
  id: string;
  action: string;
  organization_id: string | null;
  user_id: string | null;
  entity_type: string | null;
  entity_id: string | null;
  metadata: Record<string, unknown> | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
  user: UserRef | null;
}

export interface AuditLogQuery {
  page?: number;
  limit?: number;
  /** Action prefix, e.g. "project." */
  action?: string;
  entity_id?: string;
  user_id?: string;
}
