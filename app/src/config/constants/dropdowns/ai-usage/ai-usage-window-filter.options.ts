import { AiUsageWindows } from "@/features/ai-usage/interfaces/ai-usage.interfaces";

/** Reporting windows for AI usage charts and breakdowns. */
export const AiUsageWindowFilterOptions: { id: string; label: string }[] = [
  { id: String(AiUsageWindows.WEEK), label: "Last 7 days" },
  { id: String(AiUsageWindows.MONTH), label: "Last 30 days" },
  { id: String(AiUsageWindows.QUARTER), label: "Last 90 days" },
];
