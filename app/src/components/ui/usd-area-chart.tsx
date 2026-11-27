import type { FC } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CHART_COLORS } from "@/components/ui/charts";
import { formatUsd } from "@/lib/format";

const tooltipStyle = { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12, color: "var(--foreground)" };

/** Area chart for AI spend in USD (the shared SimpleAreaChart formats money as EUR). Teal = AI cost series. */
export const UsdAreaChart: FC<{ data: Record<string, unknown>[]; xKey: string; yKey: string }> = ({ data, xKey, yKey }) => (
  <ResponsiveContainer width="100%" height="100%">
    <AreaChart data={data} margin={{ top: 4, right: 12, bottom: 4, left: 0 }}>
      <defs>
        <linearGradient id={`usd-fill-${yKey}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={CHART_COLORS[1]} stopOpacity={0.25} />
          <stop offset="100%" stopColor={CHART_COLORS[1]} stopOpacity={0} />
        </linearGradient>
      </defs>
      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
      <XAxis dataKey={xKey} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} minTickGap={16} />
      <YAxis tickFormatter={(v: number) => `$${v < 1 ? v.toFixed(2) : Math.round(v)}`} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} width={56} />
      <Tooltip contentStyle={tooltipStyle} formatter={(v) => [formatUsd(Number(v)), "Cost"]} />
      <Area type="monotone" dataKey={yKey} stroke={CHART_COLORS[1]} strokeWidth={2} fill={`url(#usd-fill-${yKey})`} />
    </AreaChart>
  </ResponsiveContainer>
);
