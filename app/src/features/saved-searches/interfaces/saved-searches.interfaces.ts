import type { Paginated, UserRef } from "@/features/procurement/interfaces/procurement.interfaces";

export const SavedSearchScopes = { OPPORTUNITIES: "opportunities", CONSULTATIONS: "consultations", HISTORICAL: "historical" } as const;
export type SavedSearchScope = (typeof SavedSearchScopes)[keyof typeof SavedSearchScopes];

export const ScheduleFrequencies = { NONE: "NONE", DAILY: "DAILY", WEEKLY: "WEEKLY" } as const;
export type ScheduleFrequency = (typeof ScheduleFrequencies)[keyof typeof ScheduleFrequencies];

export const SearchVisibilities = { PRIVATE: "PRIVATE", ORGANIZATION: "ORGANIZATION" } as const;
export type SearchVisibility = (typeof SearchVisibilities)[keyof typeof SearchVisibilities];

export interface SavedSearch {
  id: string;
  organization_id: string;
  project_id: string | null;
  created_by_id: string;
  name: string;
  description: string | null;
  scope: SavedSearchScope;
  /** Stored list-endpoint params; the API normalizes every value to a string (arrays as CSV). */
  query: Record<string, string>;
  visibility: SearchVisibility;
  schedule: ScheduleFrequency;
  notify: boolean;
  last_run_at: string | null;
  last_result_count: number | null;
  created_at: string;
  updated_at: string;
  created_by?: UserRef;
  project?: { id: string; name: string } | null;
}

export interface CreateSavedSearchDto {
  name: string;
  description?: string;
  scope: SavedSearchScope;
  query: Record<string, unknown>;
  project_id?: string;
  visibility?: SearchVisibility;
  schedule?: ScheduleFrequency;
  notify?: boolean;
}

export type UpdateSavedSearchDto = Partial<CreateSavedSearchDto>;

export interface SavedSearchRunResult extends Paginated<{ id: string; title: string } & Record<string, unknown>> {
  search: { id: string; name: string; scope: SavedSearchScope; query: Record<string, string> };
}
