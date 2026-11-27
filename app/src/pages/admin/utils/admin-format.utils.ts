import { formatNumber } from "@/lib/format";

export { formatCompact, formatDurationMs, formatUsd } from "@/lib/format";

export const formatUptime = (seconds: number | null | undefined): string | null => {
  if (seconds === null || seconds === undefined) return null;
  const d = Math.floor(seconds / 86_400);
  const h = Math.floor((seconds % 86_400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${Math.floor(seconds % 60)}s`;
};

export const formatInt = (value: number | null | undefined): string => formatNumber(value ?? 0) ?? "0";

/** Pretty JSON for inspection panels. */
export const prettyJson = (value: unknown): string => {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
};

export const isEmptyJson = (value: unknown): boolean => value === null || value === undefined || (typeof value === "object" && Object.keys(value as object).length === 0);
