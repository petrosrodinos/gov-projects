import { CompetitionDatasets, HistoricalSorts, StatsDatasets, type CompetitionDataset, type HistoricalSort, type StatsDataset } from "@/features/historical/interfaces/historical.interfaces";
import { AnalyticsMetrics, type AnalyticsMetric } from "@/features/analytics/interfaces/analytics.interfaces";

/** Competitions explorer tabs (awards / contracts / payments). */
export const CompetitionDatasetOptions: { id: CompetitionDataset; label: string }[] = [
  { id: CompetitionDatasets.AWARDS, label: "Awards" },
  { id: CompetitionDatasets.CONTRACTS, label: "Contracts" },
  { id: CompetitionDatasets.PAYMENTS, label: "Payments" },
];

/** Historical intelligence statistics dataset. */
export const StatsDatasetOptions: { id: StatsDataset; label: string }[] = [
  { id: StatsDatasets.CONTRACTS, label: "Signed contracts" },
  { id: StatsDatasets.AWARDS, label: "Award decisions" },
];

export const HistoricalSortOptions: { id: HistoricalSort; label: string }[] = [
  { id: HistoricalSorts.DATE_DESC, label: "Newest first" },
  { id: HistoricalSorts.DATE_ASC, label: "Oldest first" },
  { id: HistoricalSorts.VALUE_DESC, label: "Highest value" },
  { id: HistoricalSorts.VALUE_ASC, label: "Lowest value" },
];

/** Quick date-range presets for historical queries (value = months back, "all" = no limit). */
export const HistoricalPeriodPresetOptions: { id: string; label: string; months: number | null }[] = [
  { id: "12", label: "Last 12 months", months: 12 },
  { id: "36", label: "Last 3 years", months: 36 },
  { id: "60", label: "Last 5 years", months: 60 },
  { id: "all", label: "All time", months: null },
];

/** Market analytics look-back window. */
export const AnalyticsMonthsOptions: { id: string; label: string }[] = [
  { id: "0", label: "All time" },
  { id: "6", label: "Last 6 months" },
  { id: "12", label: "Last 12 months" },
  { id: "24", label: "Last 24 months" },
  { id: "36", label: "Last 36 months" },
];

/** CPV grouping depth for market analytics. */
export const CpvLevelOptions: { id: string; label: string; description: string }[] = [
  { id: "2", label: "Division (2 digits)", description: "Broadest: whole sectors, e.g. 45 Construction work" },
  { id: "3", label: "Group (3 digits)", description: "Mid-level: subdivisions of a sector, e.g. 452 Building & civil engineering" },
  { id: "5", label: "Class (5 digits)", description: "Most specific: narrow categories, e.g. 45233 Road construction" },
];

/** Trend / timeline chart metric toggle. */
export const AnalyticsMetricOptions: { id: AnalyticsMetric; label: string }[] = [
  { id: AnalyticsMetrics.COUNT, label: "Competitions" },
  { id: AnalyticsMetrics.VALUE, label: "Total value" },
];
