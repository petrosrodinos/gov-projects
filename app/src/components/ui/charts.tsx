import { useState, type ReactNode } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Table2, BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InfoTip } from "@/components/ui/info-tip";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatMoney, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Chart colours come from CSS tokens (DESIGN.MD chart-1…6). */
export const CHART_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--chart-6)"];

type Format = "money" | "number";
const fmt = (v: number, f: Format) => (f === "money" ? formatMoney(v, true) : formatNumber(v)) ?? "";

interface ChartCardProps {
  title: string;
  description?: string;
  /** Longer explanation shown in a tooltip next to the title. */
  info?: ReactNode;
  children: ReactNode;
  table: { columns: { key: string; label: string; format?: Format; align?: "right" }[]; rows: Record<string, unknown>[] };
  actions?: ReactNode;
  className?: string;
  ariaDescription?: string;
}

/** Card with a chart and a "View as table" toggle (accessibility per DESIGN.MD). */
export function ChartCard({ title, description, info, children, table, actions, className, ariaDescription }: ChartCardProps) {
  const [asTable, setAsTable] = useState(false);
  return (
    <section className={cn("min-w-0 rounded-lg border border-border bg-card p-5", className)} aria-label={title}>
      <header className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="inline-flex items-center gap-1.5 text-card-title">
            {title}
            {info && <InfoTip label={`About ${title}`}>{info}</InfoTip>}
          </h2>
          {description && <p className="text-caption text-muted-foreground">{description}</p>}
        </div>
        <div className="flex items-center gap-1">
          {actions}
          <Button variant="ghost" size="sm" onClick={() => setAsTable((v) => !v)} aria-pressed={asTable}>
            {asTable ? <BarChart3 /> : <Table2 />} {asTable ? "View as chart" : "View as table"}
          </Button>
        </div>
      </header>
      {asTable ? (
        <div className="max-h-80 overflow-auto rounded-md border">
          <Table>
            <TableHeader className="sticky top-0 bg-surface-soft">
              <TableRow>
                {table.columns.map((c) => (
                  <TableHead key={c.key} className={cn(c.align === "right" && "text-right")}>
                    {c.label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {table.rows.map((r, i) => (
                <TableRow key={i}>
                  {table.columns.map((c) => (
                    <TableCell key={c.key} className={cn("text-[13px]", c.align === "right" && "text-right tabular-nums")}>
                      {c.format && typeof r[c.key] === "number" ? fmt(r[c.key] as number, c.format) : String(r[c.key] ?? "")}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="h-72 w-full" role="img" aria-label={ariaDescription ?? title}>
          {children}
        </div>
      )}
    </section>
  );
}

const tooltipStyle = { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12, color: "var(--foreground)" };

export function SimpleBarChart({ data, xKey, yKey, format = "number", horizontal, color = CHART_COLORS[0] }: { data: Record<string, unknown>[]; xKey: string; yKey: string; format?: Format; horizontal?: boolean; color?: string }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} layout={horizontal ? "vertical" : "horizontal"} margin={{ top: 4, right: 12, bottom: 4, left: horizontal ? 8 : 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={!horizontal} vertical={!!horizontal} />
        {horizontal ? (
          <>
            <XAxis type="number" tickFormatter={(v) => fmt(v, format)} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
            <YAxis type="category" dataKey={xKey} width={150} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickFormatter={(v: string) => (v.length > 24 ? `${v.slice(0, 23)}…` : v)} />
          </>
        ) : (
          <>
            <XAxis dataKey={xKey} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
            <YAxis tickFormatter={(v) => fmt(v, format)} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} width={64} />
          </>
        )}
        <Tooltip contentStyle={tooltipStyle} formatter={(v) => fmt(Number(v), format)} cursor={{ fill: "var(--surface-soft)" }} />
        <Bar dataKey={yKey} fill={color} radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={36} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function SimpleAreaChart({ data, xKey, yKey, format = "number", color = CHART_COLORS[0] }: { data: Record<string, unknown>[]; xKey: string; yKey: string; format?: Format; color?: string }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 4, right: 12, bottom: 4, left: 0 }}>
        <defs>
          <linearGradient id={`fill-${yKey}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.25} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey={xKey} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
        <YAxis tickFormatter={(v) => fmt(v, format)} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} width={64} />
        <Tooltip contentStyle={tooltipStyle} formatter={(v) => fmt(Number(v), format)} />
        <Area type="monotone" dataKey={yKey} stroke={color} strokeWidth={2} fill={`url(#fill-${yKey})`} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
