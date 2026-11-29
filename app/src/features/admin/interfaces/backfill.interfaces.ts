export const BackfillStatuses = {
  PENDING: "PENDING",
  RUNNING: "RUNNING",
  PAUSED: "PAUSED",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
  CANCELLED: "CANCELLED",
} as const;
export type BackfillStatus = (typeof BackfillStatuses)[keyof typeof BackfillStatuses];

export const BackfillDatasets = {
  NOTICE: "notice",
  REQUEST: "request",
  AUCTION: "auction",
  CONTRACT: "contract",
  PAYMENT: "payment",
} as const;
export type BackfillDataset = (typeof BackfillDatasets)[keyof typeof BackfillDatasets];

/** Pseudo-dataset the API appends to link stored awards/contracts to their tenders. */
export const BACKFILL_RELINK_PHASE = "relink";

export const BackfillActions = {
  START: "start",
  PAUSE: "pause",
  CANCEL: "cancel",
  RETRY_FAILED: "retry-failed",
} as const;
export type BackfillAction = (typeof BackfillActions)[keyof typeof BackfillActions];

export interface BackfillDatasetState {
  id: string;
  run_id: string;
  dataset: string;
  position: number;
  status: BackfillStatus;
  total_days: number;
  days_done: number;
  days_failed: number;
  current_day: string | null;
  records_fetched: number;
  records_created: number;
  records_updated: number;
  records_skipped: number;
  records_failed: number;
  requests_made: number;
  last_error: string | null;
  started_at: string | null;
  finished_at: string | null;
  updated_at: string;
}

export interface BackfillRun {
  id: string;
  source_id: string;
  source: { code: string; name: string };
  name: string | null;
  status: BackfillStatus;
  date_from: string;
  date_to: string;
  datasets: string[];
  newest_first: boolean;
  requests_per_minute: number;
  slice_pages: number;
  max_day_attempts: number;
  relink_when_done: boolean;
  records_fetched: number;
  records_created: number;
  records_updated: number;
  records_skipped: number;
  records_failed: number;
  requests_made: number;
  error: string | null;
  started_at: string | null;
  paused_at: string | null;
  finished_at: string | null;
  last_activity_at: string | null;
  created_at: string;
  dataset_state: BackfillDatasetState[];
}

export interface BackfillRunDetail extends BackfillRun {
  failed_days: number;
  platform_requests_per_minute: number;
}

export interface BackfillDay {
  run_id: string;
  dataset: string;
  day: string;
  status: "DONE" | "FAILED";
  records_fetched: number;
  requests_made: number;
  attempts: number;
  error: string | null;
  updated_at: string;
}

export interface BackfillDaysQuery {
  dataset?: string;
  status?: "DONE" | "FAILED";
  page?: number;
  limit?: number;
}

export interface BackfillConfigDto {
  name?: string | null;
  date_from: string;
  date_to: string;
  datasets: BackfillDataset[];
  newest_first: boolean;
  requests_per_minute: number;
  slice_pages: number;
  max_day_attempts: number;
  relink_when_done: boolean;
}

export interface CoverageDataset {
  dataset: string;
  label: string;
  total: number;
  oldest: string | null;
  newest: string | null;
  last_30_days: number;
  checkpoint: { cursor: unknown; last_source_date: string | null; last_successful_sync: string | null; updated_at: string } | null;
}

export interface BackfillCoverage {
  datasets: CoverageDataset[];
  unlinked_awards_and_contracts: number;
  platform_requests_per_minute: number;
  generated_at: string;
}

export interface BackfillMonthly {
  dataset: string;
  label: string;
  months: { month: string; count: number }[];
}
