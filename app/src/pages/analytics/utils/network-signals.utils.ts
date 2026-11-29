import { getNetworkSignalOption } from "@/config/constants/dropdowns/market/network-form.options";
import { NetworkSignalKeys, type NetworkSignalKey, type NetworkSignals, type NetworkTimeline } from "@/features/analytics/interfaces/analytics.interfaces";
import type { ChartTokens } from "../hooks/use-chart-tokens";

/** 0 = fine, 1 = watch, 2 = high; null when the signal is not reported. */
export type SignalBand = 0 | 1 | 2 | null;

export const signalBand = (key: NetworkSignalKey, value: number | null | undefined): SignalBand => {
  const opt = getNetworkSignalOption(key);
  if (value == null || !opt.thresholds) return null;
  const [lo, hi] = opt.thresholds;
  if (opt.invert) return value >= lo ? 0 : value >= hi ? 1 : 2;
  return value < lo ? 0 : value < hi ? 1 : 2;
};

export const bandColor = (band: SignalBand, t: ChartTokens): string => (band == null ? t.muted : [t.success, t.warning, t.danger][band]);

/** Line colour for a flow/edge under the active layer. */
export const signalColor = (key: NetworkSignalKey, signals: NetworkSignals, t: ChartTokens, fallback: string): string =>
  key === NetworkSignalKeys.VOLUME ? fallback : bandColor(signalBand(key, signals[key]), t);

/** Amount up to and including `period` (null = the whole window). */
export const amountUpTo = (timeline: NetworkTimeline, total: number, period: number | null): number => {
  if (period == null) return total;
  let sum = 0;
  for (const [i, v] of timeline) {
    if (i > period) break;
    sum += v;
  }
  return sum;
};
