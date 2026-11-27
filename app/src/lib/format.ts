/** Formatting per DESIGN.MD: el-GR money (€66.500), dd/MM/yyyy dates, tabular numbers. */

const num = new Intl.NumberFormat("el-GR");
const num1 = new Intl.NumberFormat("el-GR", { maximumFractionDigits: 1 });

/** DESIGN.MD money: "€66.500" (el-GR grouping, € prefix); compact "€1,2M" / "€850K". */
export const formatMoney = (value: number | null | undefined, compact = false): string | null => {
  if (value === null || value === undefined || Number.isNaN(value)) return null;
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  if (compact) {
    if (abs >= 1e9) return `${sign}€${num1.format(abs / 1e9)}B`;
    if (abs >= 1e6) return `${sign}€${num1.format(abs / 1e6)}M`;
    if (abs >= 1e4) return `${sign}€${num1.format(abs / 1e3)}K`;
  }
  return `${sign}€${num.format(Math.round(abs))}`;
};

export const formatNumber = (value: number | null | undefined): string | null => (value === null || value === undefined ? null : num.format(value));

export const formatPercent = (value: number | null | undefined, digits = 0): string | null => (value === null || value === undefined ? null : `${(value * 100).toFixed(digits)}%`);

const pad = (n: number) => String(n).padStart(2, "0");

export const formatDate = (value: string | Date | null | undefined): string | null => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
};

export const formatDateTime = (value: string | Date | null | undefined): string | null => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return `${formatDate(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const daysUntil = (value: string | Date | null | undefined): number | null => {
  if (!value) return null;
  const ms = new Date(value).getTime() - Date.now();
  return Math.floor(ms / 86_400_000);
};

export const formatRelative = (value: string | Date | null | undefined): string | null => {
  if (!value) return null;
  const diff = new Date(value).getTime() - Date.now();
  const abs = Math.abs(diff);
  const minutes = Math.round(abs / 60_000);
  const hours = Math.round(abs / 3_600_000);
  const days = Math.round(abs / 86_400_000);
  const text = minutes < 60 ? `${minutes} min` : hours < 48 ? `${hours} h` : `${days} days`;
  if (minutes < 1) return "just now";
  return diff > 0 ? `in ${text}` : `${text} ago`;
};

export const initials = (value: string | null | undefined): string =>
  (value ?? "")
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "?";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 4 });

/** AI costs are billed in USD (not EUR procurement money). */
export const formatUsd = (value: number | null | undefined): string => usd.format(value ?? 0);

/** DESIGN.MD compact style shared with money: "1,7M", "52,2K" (el-GR decimal comma, Latin suffixes). */
export const formatCompact = (value: number | null | undefined): string => {
  const v = value ?? 0;
  const abs = Math.abs(v);
  if (abs >= 1e9) return `${num1.format(v / 1e9)}B`;
  if (abs >= 1e6) return `${num1.format(v / 1e6)}M`;
  if (abs >= 1e4) return `${num1.format(v / 1e3)}K`;
  return num.format(Math.round(v));
};

/** 1234 → "1.2 s", 340 → "340 ms", 125000 → "2m 5s". */
export const formatDurationMs = (ms: number | null | undefined): string | null => {
  if (ms === null || ms === undefined) return null;
  if (ms < 1000) return `${ms} ms`;
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(1)} s`;
  const m = Math.floor(s / 60);
  const rest = Math.round(s % 60);
  if (m < 60) return `${m}m ${rest}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
};
