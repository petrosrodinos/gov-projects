import { useState, type FC, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { BarChart3 } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { KpiCard } from "@/components/ui/kpi-card";
import { InfoTip } from "@/components/ui/info-tip";
import { ChartCard, SimpleAreaChart, SimpleBarChart } from "@/components/ui/charts";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Money } from "@/components/ui/data-unavailable";
import { useGetProjectAnalytics } from "@/features/projects/hooks/use-projects";
import { AnalyticsMonthsOptions } from "@/config/constants/dropdowns/market/market-form.options";
import { formatNumber } from "@/lib/format";
import { Routes } from "@/routes/routes";

const ChartSkeleton = () => <Skeleton className="h-[360px] w-full rounded-lg" />;

const TableCard: FC<{ title: string; description: string; info?: ReactNode; children: ReactNode }> = ({ title, description, info, children }) => (
  <section className="min-w-0 rounded-lg border border-border bg-card">
    <header className="border-b border-border px-5 py-4">
      <h2 className="inline-flex items-center gap-1.5 text-card-title">
        {title}
        {info && <InfoTip label={`About ${title}`}>{info}</InfoTip>}
      </h2>
      <p className="text-caption text-muted-foreground">{description}</p>
    </header>
    <div className="overflow-x-auto">{children}</div>
  </section>
);

export const AnalyticsTab: FC<{ projectId: string }> = ({ projectId }) => {
  const [months, setMonths] = useState("0");
  const { overview, cpv, authorities, suppliers, trends } = useGetProjectAnalytics(projectId, { months: Number(months) });
  const o = overview.data;

  if (overview.isError) {
    return (
      <div className="rounded-lg border border-border bg-card">
        <EmptyState icon={BarChart3} title="Market analytics unavailable" description={overview.error.message} />
      </div>
    );
  }

  const trendRows = (trends.data ?? []).map((t) => ({ ...t }));
  const cpvRows = (cpv.data ?? []).map((c) => ({ label: c.label, total_value: c.total_value, competitions: c.competitions, code: c.cpv_code ?? c.cpv_prefix }));

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-border bg-surface-soft px-4 py-3 text-[13px] text-muted-foreground">
        <p className="font-medium text-foreground">What am I looking at?</p>
        <p className="mt-1">
          This is market intelligence for your project, not a list of tenders to bid on. It looks at <strong className="font-medium text-foreground">contracts already signed</strong> in the period you choose that match this project&apos;s keywords, CPV codes, regions and budget. Use it to see how big the
          market is, which authorities buy, who your competitors are and what contracts typically cost. The only exception is the <strong className="font-medium text-foreground">Open now</strong> card, which counts tenders you can still bid on. To see those tenders, open the Opportunities tab.
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[13px] text-muted-foreground">
          Signed contracts matching this project's criteria.
          {o?.sampled && " Figures are based on a sample of the most recent contracts."}
        </p>
        <Select value={months} onValueChange={setMonths}>
          <SelectTrigger className="sm:w-[180px]" aria-label="Period">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {AnalyticsMonthsOptions.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Contracts" info="The number of signed contracts in the selected period that match this project. The caption shows how many different public bodies bought them and how many different suppliers won them." value={formatNumber(o?.contracts) ?? "0"} caption={o ? `${formatNumber(o.distinct_authorities)} authorities · ${formatNumber(o.distinct_suppliers)} suppliers` : undefined} loading={overview.isPending} />
        <KpiCard label="Total value" info="The combined value of all those contracts. It shows how big this market is. Contracts with no recorded value are left out." value={<Money value={o?.total_value} compact />} caption="Signed contract value" loading={overview.isPending} />
        <KpiCard label="Median contract" info="The middle contract value: half the contracts cost less, half cost more. It is a better guide to a typical price than the average, because a few very large contracts push the average up. Use it to sense what budget to expect." value={<Money value={o?.median_value} compact />} caption={o ? <>Average <Money value={o.average_value} compact /></> : undefined} loading={overview.isPending} />
        <KpiCard label="Open now" info="Tenders matching this project that are open for bids right now (deadline not passed). This is the only card about current opportunities. The caption shows their total estimated value and how many more are upcoming: announced but not yet open." value={formatNumber(o?.active_opportunities) ?? "0"} caption={o ? <>Worth <Money value={o.active_estimated_value} compact /> · {formatNumber(o.upcoming_opportunities)} upcoming</> : undefined} loading={overview.isPending} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {trends.isPending ? (
          <ChartSkeleton />
        ) : trendRows.length ? (
          <ChartCard
            title="Contract value over time"
            description="Total signed value per period"
            info="How much was signed in each month. Peaks show when authorities tend to buy, such as the end of the budget year, so you can time your sales and bid preparation. A rising line means a growing market."
            table={{ columns: [{ key: "period", label: "Period" }, { key: "competitions", label: "Contracts", format: "number", align: "right" }, { key: "total_value", label: "Total value", format: "money", align: "right" }], rows: trendRows }}
          >
            <SimpleAreaChart data={trendRows} xKey="period" yKey="total_value" format="money" />
          </ChartCard>
        ) : (
          <div className="rounded-lg border border-border bg-card">
            <EmptyState icon={BarChart3} title="No contracts in this period" description="Try a longer period or broaden the project's criteria." />
          </div>
        )}
        {cpv.isPending ? (
          <ChartSkeleton />
        ) : cpvRows.length ? (
          <ChartCard
            title="Top CPV categories"
            description="By total signed value"
            info="CPV is the EU code system for what is being bought (for example 72000000 is IT services). This shows which categories take the most money in your market. Use it to find categories to add to your CPV codes, or to see where your niche sits."
            table={{ columns: [{ key: "code", label: "CPV" }, { key: "label", label: "Category" }, { key: "competitions", label: "Contracts", format: "number", align: "right" }, { key: "total_value", label: "Total value", format: "money", align: "right" }], rows: cpvRows }}
          >
            <SimpleBarChart data={cpvRows} xKey="label" yKey="total_value" format="money" horizontal />
          </ChartCard>
        ) : (
          <div className="rounded-lg border border-border bg-card">
            <EmptyState icon={BarChart3} title="No CPV data" description="No categorised contracts were found for this period." />
          </div>
        )}
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <TableCard title="Top contracting authorities" description="Who spends the most in this market" info="Authorities are the public bodies that buy (municipalities, ministries, hospitals and so on). These are the biggest buyers of what this project tracks, so they are your best targets for building relationships and watching for new tenders.">
          {authorities.isPending ? (
            <div className="space-y-2 p-5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-9 w-full" />
              ))}
            </div>
          ) : !authorities.data?.length ? (
            <p className="px-5 py-6 text-[13px] italic text-muted-foreground">No authorities in this period.</p>
          ) : (
            <Table className="min-w-[520px]">
              <TableHeader className="bg-surface-soft">
                <TableRow>
                  <TableHead>Authority</TableHead>
                  <TableHead className="text-right">
                    <span className="inline-flex items-center gap-1">
                      Contracts <InfoTip label="About Contracts">How many matching contracts this authority signed in the period.</InfoTip>
                    </span>
                  </TableHead>
                  <TableHead className="text-right">
                    <span className="inline-flex items-center gap-1">
                      Total spending <InfoTip label="About Total spending">The combined value of those contracts. A higher number means a bigger buyer.</InfoTip>
                    </span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {authorities.data.map((a) => (
                  <TableRow key={a.authority.id}>
                    <TableCell className="max-w-[280px]">
                      <Link to={Routes.authorities.detail(a.authority.id)} className="line-clamp-2 font-medium hover:text-primary hover:underline">
                        {a.authority.name}
                      </Link>
                      {a.most_common_category && <span className="block truncate text-caption text-muted-foreground">{a.most_common_category}</span>}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(a.procurements)}</TableCell>
                    <TableCell className="text-right">
                      <Money value={a.total_spending} compact />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TableCard>
        <TableCard title="Top suppliers" description="Most frequent winners — your likely competitors" info="The companies that won the most of these contracts. They are your likely competitors. Click a name to see what they have won, from which authorities and at what prices, which helps you price and position your bids.">
          {suppliers.isPending ? (
            <div className="space-y-2 p-5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-9 w-full" />
              ))}
            </div>
          ) : !suppliers.data?.length ? (
            <p className="px-5 py-6 text-[13px] italic text-muted-foreground">No suppliers in this period.</p>
          ) : (
            <Table className="min-w-[520px]">
              <TableHeader className="bg-surface-soft">
                <TableRow>
                  <TableHead>Supplier</TableHead>
                  <TableHead className="text-right">
                    <span className="inline-flex items-center gap-1">
                      Contracts won <InfoTip label="About Contracts won">How many matching contracts this supplier won in the period.</InfoTip>
                    </span>
                  </TableHead>
                  <TableHead className="text-right">
                    <span className="inline-flex items-center gap-1">
                      Total value <InfoTip label="About Total value">The combined value of the contracts this supplier won. The line under the name shows how many different authorities they sell to.</InfoTip>
                    </span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {suppliers.data.map((s) => (
                  <TableRow key={s.supplier.id}>
                    <TableCell className="max-w-[280px]">
                      <Link to={Routes.suppliers.detail(s.supplier.id)} className="line-clamp-2 font-medium hover:text-primary hover:underline">
                        {s.supplier.name}
                      </Link>
                      <span className="block text-caption text-muted-foreground">{formatNumber(s.authorities_count)} authorities</span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(s.contracts_won)}</TableCell>
                    <TableCell className="text-right">
                      <Money value={s.total_contract_value} compact />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TableCard>
      </div>
    </div>
  );
};
