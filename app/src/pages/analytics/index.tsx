import { useMemo, type FC, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Activity, AlertTriangle, Building2, CalendarClock, FileSignature, Megaphone, Scale, SearchX, Sigma, Truck, Wallet } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { KpiCard } from "@/components/ui/kpi-card";
import { Money } from "@/components/ui/data-unavailable";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChartCard, SimpleAreaChart, SimpleBarChart, CHART_COLORS } from "@/components/ui/charts";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/empty-state";
import { AnalyticsMetricOptions, AnalyticsMonthsOptions, CpvLevelOptions } from "@/config/constants/dropdowns/market/market-form.options";
import { RegionFilterOptions } from "@/config/constants/dropdowns/shared/region.options";
import { formatNumber } from "@/lib/format";
import { Routes } from "@/routes/routes";
import { useGetProjects } from "@/features/projects/hooks/use-projects";
import { useCpvLabels } from "@/features/reference/hooks/use-reference";
import { useAnalyticsAuthorities, useAnalyticsCpv, useAnalyticsOverview, useAnalyticsSuppliers, useAnalyticsTrends } from "@/features/analytics/hooks/use-analytics";
import { useTopCompetitors } from "@/features/competitors/hooks/use-competitors";
import { AnalyticsMetrics, type AnalyticsQuery } from "@/features/analytics/interfaces/analytics.interfaces";
import { AuthorityStatsTable, CpvStatsTable, SectionCard, SupplierStatsTable, TableState } from "./components/analytics-tables";
import { CompetitorSection } from "./components/competitor-section";
import { NetworkSection } from "./components/network/network-section";

const MONTHS = ["0", "6", "12", "24", "36"];
const NETWORK_DEFAULT_MONTHS = "6";
const LEVELS = ["2", "3", "5"];
const TABS = ["overview", "network", "categories", "authorities", "suppliers"];

const Control: FC<{ label: string; id: string; children: ReactNode }> = ({ label, id, children }) => (
  <div className="flex min-w-0 flex-col gap-1.5">
    <Label htmlFor={id} className="text-[12px] font-medium text-muted-foreground">
      {label}
    </Label>
    {children}
  </div>
);

const AnalyticsPage: FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab") ?? "";
  const tab = TABS.includes(tabParam) ? tabParam : "overview";
  // The network is heavy on all-time data, so it opens on the last 6 months; "All time" is one click away.
  const defaultMonths = tab === "network" ? NETWORK_DEFAULT_MONTHS : "0";
  const months = MONTHS.includes(searchParams.get("months") ?? "") ? searchParams.get("months")! : defaultMonths;
  const level = LEVELS.includes(searchParams.get("level") ?? "") ? searchParams.get("level")! : "3";
  const region = searchParams.get("region") ?? "all";
  const projectId = searchParams.get("project_id") ?? "all";
  const metric = searchParams.get("metric") === AnalyticsMetrics.VALUE ? AnalyticsMetrics.VALUE : AnalyticsMetrics.COUNT;
  const { data: projects = [] } = useGetProjects();

  const setParam = (key: string, value: string, fallback: string) => {
    const next = new URLSearchParams(searchParams);
    if (value === fallback) next.delete(key);
    else next.set(key, value);
    setSearchParams(next, { replace: true });
  };

  const query: AnalyticsQuery = useMemo(
    () => ({
      months: Number(months),
      project_id: projectId === "all" ? undefined : projectId,
      region: region === "all" ? undefined : [region],
    }),
    [months, projectId, region],
  );
  const cpvQuery = useMemo(() => ({ ...query, level: Number(level) as 2 | 3 | 5 }), [query, level]);

  const overview = useAnalyticsOverview(query);
  const trends = useAnalyticsTrends(query);
  const cpv = useAnalyticsCpv(cpvQuery);
  const authorities = useAnalyticsAuthorities(query);
  const suppliers = useAnalyticsSuppliers(query);
  const competitors = useTopCompetitors({
    months: Number(months) === 0 ? 120 : Math.max(Number(months), 12),
    project_id: query.project_id,
    region: query.region,
    limit: 10,
  });

  const supplierCpvs = useMemo(
    () => Array.from(new Set([...(suppliers.data ?? []).flatMap((s) => s.categories.slice(0, 3)), ...(competitors.data?.suppliers ?? []).flatMap((s) => s.relevant_cpvs.slice(0, 4))])),
    [suppliers.data, competitors.data],
  );
  const { data: cpvLabels } = useCpvLabels(supplierCpvs);

  const o = overview.data;
  const trendRows = (trends.data ?? []).map((t) => ({
    period: t.period,
    competitions: t.competitions,
    total_value: t.total_value ?? 0,
    average_value: t.average_value ?? 0,
  }));
  const cpvRows = (cpv.data ?? []).map((c) => ({
    label: c.label,
    competitions: c.competitions,
    total_value: c.total_value ?? 0,
    average_value: c.average_value ?? 0,
    median_value: c.median_value ?? 0,
  }));
  const historicalLink = (() => {
    const next = new URLSearchParams();
    if (query.project_id) next.set("project_id", query.project_id);
    if (region !== "all") next.set("region", region);
    const qs = next.toString();
    return qs ? `${Routes.historical}?${qs}` : Routes.historical;
  })();

  return (
    <PageContainer className={tab === "network" ? "max-w-none" : undefined}>
      <PageHeader title="Market Analytics" description="Who buys what, how much is spent and which suppliers win — computed from signed public contracts." />

      <div className="grid gap-3 rounded-lg border border-border bg-surface-soft p-3 sm:grid-cols-2 lg:grid-cols-4">
        <Control label="Period" id="an-months">
          <Select value={months} onValueChange={(v) => setParam("months", v, defaultMonths)}>
            <SelectTrigger id="an-months" className="h-9 bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {AnalyticsMonthsOptions.map((opt) => (
                <SelectItem key={opt.id} value={opt.id}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Control>
        <Control label="Project scope" id="an-project">
          <Select value={projectId} onValueChange={(v) => setParam("project_id", v, "all")}>
            <SelectTrigger id="an-project" className="h-9 bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Whole market</SelectItem>
              {projects.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Control>
        <Control label="Region" id="an-region">
          <Select value={region} onValueChange={(v) => setParam("region", v, "all")}>
            <SelectTrigger id="an-region" className="h-9 bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RegionFilterOptions.map((opt) => (
                <SelectItem key={opt.id} value={opt.id}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Control>
        <Control label="CPV grouping" id="an-level">
          <Select value={level} onValueChange={(v) => setParam("level", v, "3")}>
            <SelectTrigger id="an-level" className="h-9 bg-card">
              <SelectValue>{CpvLevelOptions.find((o) => o.id === level)?.label}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {CpvLevelOptions.map((opt) => (
                <SelectItem key={opt.id} value={opt.id}>
                  <span className="flex flex-col items-start gap-0.5">
                    <span>{opt.label}</span>
                    <span className="text-xs text-muted-foreground">{opt.description}</span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Control>
      </div>

      {o?.sampled && (
        <p className="flex items-center gap-2 rounded-md bg-info-soft px-3 py-2 text-[13px]">
          <AlertTriangle className="size-4 shrink-0 text-info" aria-hidden />
          Figures are based on the 60.000 most recent contracts in scope. Choose a shorter period or a project for exact figures.
        </p>
      )}
      {overview.isError && <EmptyState icon={AlertTriangle} title="Market overview unavailable" description={overview.error.message} />}

      <Tabs value={tab} onValueChange={(v) => setParam("tab", v, "overview")} className="space-y-4">
        <div className="scrollbar-none -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
          <TabsList className="w-max">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="network">Network</TabsTrigger>
            <TabsTrigger value="categories">Categories</TabsTrigger>
            <TabsTrigger value="authorities">Authorities</TabsTrigger>
            <TabsTrigger value="suppliers">Suppliers</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="overview" className="mt-0 space-y-4">
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard label="Contracts signed" icon={FileSignature} loading={overview.isPending} value={formatNumber(o?.contracts) ?? "0"} caption={months === "0" ? "All time" : `Last ${months} months`} />
              <KpiCard label="Total value" icon={Wallet} loading={overview.isPending} value={<Money value={o?.total_value} compact />} caption="Excl. VAT" />
              <KpiCard label="Average contract" icon={Sigma} loading={overview.isPending} value={<Money value={o?.average_value} compact />} />
              <KpiCard label="Median contract" icon={Scale} loading={overview.isPending} value={<Money value={o?.median_value} compact />} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard
                label="Active opportunities"
                icon={Activity}
                loading={overview.isPending}
                value={formatNumber(o?.active_opportunities) ?? "0"}
                caption={
                  o?.active_estimated_value ? (
                    <>
                      Est. <Money value={o.active_estimated_value} compact />
                    </>
                  ) : undefined
                }
                to={Routes.opportunities.root}
              />
              <KpiCard label="Upcoming requests" icon={CalendarClock} loading={overview.isPending} value={formatNumber(o?.upcoming_opportunities) ?? "0"} />
              <KpiCard label="Open consultations" icon={Megaphone} loading={overview.isPending} value={formatNumber(o?.open_consultations) ?? "0"} to={Routes.consultations.root} />
              <KpiCard
                label="Buyers · suppliers"
                icon={Building2}
                loading={overview.isPending}
                value={`${formatNumber(o?.distinct_authorities) ?? 0} · ${formatNumber(o?.distinct_suppliers) ?? 0}`}
                caption="Distinct in period"
              />
            </div>
          </div>

          <ChartCard
            title="Market trend"
            description={metric === AnalyticsMetrics.COUNT ? "Contracts signed per period" : "Total contract value per period (excl. VAT)"}
            table={{
              columns: [
                { key: "period", label: "Period" },
                {
                  key: "competitions",
                  label: "Contracts",
                  format: "number",
                  align: "right",
                },
                {
                  key: "total_value",
                  label: "Total value",
                  format: "money",
                  align: "right",
                },
                {
                  key: "average_value",
                  label: "Average",
                  format: "money",
                  align: "right",
                },
              ],
              rows: trendRows,
            }}
            actions={
              <Select value={metric} onValueChange={(v) => setParam("metric", v, AnalyticsMetrics.COUNT)}>
                <SelectTrigger className="h-8 w-[140px]" aria-label="Trend metric">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AnalyticsMetricOptions.map((opt) => (
                    <SelectItem key={opt.id} value={opt.id}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            }
          >
            {trends.isPending ? (
              <Skeleton className="h-full w-full" />
            ) : trendRows.length ? (
              <SimpleAreaChart
                data={trendRows}
                xKey="period"
                yKey={metric === AnalyticsMetrics.COUNT ? "competitions" : "total_value"}
                format={metric === AnalyticsMetrics.COUNT ? "number" : "money"}
                color={CHART_COLORS[0]}
              />
            ) : (
              <EmptyState icon={SearchX} title="No contracts in this period" />
            )}
          </ChartCard>
        </TabsContent>

        <TabsContent value="network" className="mt-0">
          <NetworkSection months={query.months ?? 0} onMonthsChange={(v) => setParam("months", v, defaultMonths)} projectId={query.project_id} region={query.region} />
        </TabsContent>

        <TabsContent value="categories" className="mt-0">
          <div className="grid gap-4 xl:grid-cols-2">
            <ChartCard
              title="Spending by CPV category"
              description="Top categories by total contract value"
              table={{
                columns: [
                  { key: "label", label: "Category" },
                  {
                    key: "competitions",
                    label: "Contracts",
                    format: "number",
                    align: "right",
                  },
                  {
                    key: "total_value",
                    label: "Total",
                    format: "money",
                    align: "right",
                  },
                ],
                rows: cpvRows,
              }}
            >
              {cpv.isPending ? (
                <Skeleton className="h-full w-full" />
              ) : cpvRows.length ? (
                <SimpleBarChart data={cpvRows.slice(0, 10)} xKey="label" yKey="total_value" format="money" horizontal color={CHART_COLORS[0]} />
              ) : (
                <EmptyState icon={SearchX} title="No category data" />
              )}
            </ChartCard>
            <SectionCard title="Categories" description="Competitions, total, average and median contract value per CPV category">
              <TableState loading={cpv.isPending} empty={!cpv.data?.length} error={cpv.error?.message}>
                <CpvStatsTable rows={cpv.data ?? []} />
              </TableState>
            </SectionCard>
          </div>
        </TabsContent>

        <TabsContent value="authorities" className="mt-0">
          <SectionCard
            title="Top contracting authorities"
            description="Ranked by total spending in the period"
            actions={
              <Link to={historicalLink} className="text-[13px] text-primary hover:underline">
                Explore in Historical Intelligence →
              </Link>
            }
          >
            <TableState loading={authorities.isPending} empty={!authorities.data?.length} error={authorities.error?.message}>
              <AuthorityStatsTable rows={authorities.data ?? []} />
            </TableState>
          </SectionCard>
        </TabsContent>

        <TabsContent value="suppliers" className="mt-0 space-y-4">
          <SectionCard title="Top suppliers" description="Ranked by contracts won in the period">
            <TableState loading={suppliers.isPending} empty={!suppliers.data?.length} error={suppliers.error?.message}>
              <SupplierStatsTable rows={suppliers.data ?? []} cpvLabels={cpvLabels} />
            </TableState>
          </SectionCard>

          <CompetitorSection data={competitors.data} loading={competitors.isPending} error={competitors.error?.message} cpvLabels={cpvLabels} />
        </TabsContent>
      </Tabs>

      <p className="inline-flex items-center gap-1.5 text-caption text-muted-foreground">
        <Truck className="size-3" aria-hidden /> Values exclude VAT. Records without a value are excluded, never estimated.
      </p>
    </PageContainer>
  );
};

export default AnalyticsPage;
