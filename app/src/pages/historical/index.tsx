import { useMemo, type FC, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, ListFilter, SearchX, Table2 } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChartCard, SimpleAreaChart, CHART_COLORS } from "@/components/ui/charts";
import { EmptyState } from "@/components/ui/empty-state";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { AnalyticsMetricOptions, HistoricalPeriodPresetOptions, StatsDatasetOptions } from "@/config/constants/dropdowns/market/market-form.options";
import { formatDateTime, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Routes } from "@/routes/routes";
import { useCpvLabels } from "@/features/reference/hooks/use-reference";
import { useGetHistoricalAwards, useGetHistoricalContracts, useGetHistoricalStats } from "@/features/historical/hooks/use-historical";
import { useAnalyticsAuthorities } from "@/features/analytics/hooks/use-analytics";
import { applyHistoricalFilterPatch, clearHistoricalFilters, parseHistoricalFilters, toHistoricalQuery } from "@/features/historical/utils/historical-query.utils";
import { HistoricalSorts, StatsDatasets, type HistoricalFilters, type StatsDataset } from "@/features/historical/interfaces/historical.interfaces";
import { AnalyticsMetrics, type AnalyticsMetric } from "@/features/analytics/interfaces/analytics.interfaces";
import { HistoricalFilterBar } from "@/pages/competitions/components/historical-filter-bar";
import { AwardsTable, ContractsTable } from "@/pages/competitions/components/records-tables";
import { AwardRatePanel, BudgetVsFinalPanel, RepeatBuyersPanel, StatsKpiRow, ValueDistribution, WinningSuppliersPanel } from "./components/stats-panels";

const VIEWS = ["overview", "trend", "winners", "records"];

const isoMonthsAgo = (months: number) => {
  const d = new Date();
  d.setMonth(d.getMonth() - months);
  return d.toISOString().slice(0, 10);
};

const HistoricalPage: FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => parseHistoricalFilters(searchParams), [searchParams]);
  const dataset: StatsDataset = searchParams.get("dataset") === StatsDatasets.AWARDS ? StatsDatasets.AWARDS : StatsDatasets.CONTRACTS;
  const metric: AnalyticsMetric = searchParams.get("metric") === AnalyticsMetrics.VALUE ? AnalyticsMetrics.VALUE : AnalyticsMetrics.COUNT;
  const view = VIEWS.includes(searchParams.get("view") ?? "") ? searchParams.get("view")! : "overview";
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const limit = [25, 50, 100].includes(Number(searchParams.get("limit"))) ? Number(searchParams.get("limit")) : 25;

  const baseQuery = useMemo(() => toHistoricalQuery(filters), [filters]);
  const statsQuery = useMemo(() => ({ ...baseQuery, dataset }), [baseQuery, dataset]);
  const recordsQuery = useMemo(
    () =>
      toHistoricalQuery(filters, {
        page,
        limit,
        sort: HistoricalSorts.DATE_DESC,
      }),
    [filters, page, limit],
  );

  const stats = useGetHistoricalStats(statsQuery);
  const contracts = useGetHistoricalContracts(recordsQuery, dataset === StatsDatasets.CONTRACTS);
  const awards = useGetHistoricalAwards(recordsQuery, dataset === StatsDatasets.AWARDS);
  const records = dataset === StatsDatasets.CONTRACTS ? contracts : awards;
  const recordRows: { cpv_codes: string[] }[] = useMemo(() => records.data?.data ?? [], [records.data]);
  const { data: cpvLabels } = useCpvLabels(useMemo(() => Array.from(new Set(recordRows.flatMap((r) => r.cpv_codes.slice(0, 2)))), [recordRows]));
  const buyers = useAnalyticsAuthorities({
    months: 36,
    limit: 10,
    cpv: baseQuery.cpv,
    region: baseQuery.region,
    project_id: baseQuery.project_id,
  });

  const setParam = (key: string, value: string | null, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    if (value === null) next.delete(key);
    else next.set(key, value);
    if (resetPage) next.delete("page");
    setSearchParams(next, { replace: key !== "page" });
  };
  const onFilterChange = (patch: Partial<HistoricalFilters>) =>
    setSearchParams(applyHistoricalFilterPatch(searchParams, patch), {
      replace: true,
    });

  const activePreset = HistoricalPeriodPresetOptions.find((p) => (p.months === null ? !filters.date_from && !filters.date_to : filters.date_from === isoMonthsAgo(p.months) && !filters.date_to))?.id;
  const timeline = (stats.data?.timeline ?? []).map((t) => ({
    period: t.period,
    count: t.count,
    total: t.total,
  }));
  const explorerLink = (() => {
    const next = new URLSearchParams(searchParams);
    ["dataset", "metric", "page", "limit", "view"].forEach((k) => next.delete(k));
    next.set("tab", dataset);
    return `${Routes.competitions.root}?${next.toString()}`;
  })();
  const s = stats.data;

  const statsGate = (content: ReactNode) =>
    stats.isError ? (
      <EmptyState icon={AlertTriangle} title="Statistics unavailable" description={stats.error.message} action={<Button onClick={() => stats.refetch()}>Try again</Button>} />
    ) : (
      <div className={cn("space-y-6 transition-opacity", stats.isFetching && !stats.isPending && "opacity-70")} aria-busy={stats.isFetching}>
        {s?.sampled && (
          <p className="flex items-center gap-2 rounded-md bg-info-soft px-3 py-2 text-[13px]">
            <AlertTriangle className="size-4 shrink-0 text-info" aria-hidden />
            Statistics are computed on the 50.000 most recent matching records. Narrow the filters for exact figures.
          </p>
        )}
        {stats.isPending ? (
          <div className="grid gap-4 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-56 w-full rounded-lg" />
            ))}
          </div>
        ) : s && s.count === 0 ? (
          <div className="rounded-lg border border-border bg-card">
            <EmptyState icon={SearchX} title="No comparable procurements found" description="Widen the period, remove CPV codes or clear the keyword to find similar procurements." />
          </div>
        ) : s ? (
          <>
            {content}
            <p className="text-caption text-muted-foreground">
              Computed {formatDateTime(s.generated_at)} from official {dataset === StatsDatasets.CONTRACTS ? "contract" : "award"} records. Missing values are excluded, never estimated.
            </p>
          </>
        ) : null}
      </div>
    );

  return (
    <PageContainer>
      <PageHeader
        title="Historical Intelligence"
        description="Similar procurements, who won them, typical values and how final prices compare with budgets."
        actions={
          <Button variant="outline" asChild>
            <Link to={explorerLink}>
              <Table2 /> Open in Competitions explorer
            </Link>
          </Button>
        }
      />

      <HistoricalFilterBar
        filters={filters}
        onChange={onFilterChange}
        onClear={() =>
          setSearchParams(clearHistoricalFilters(searchParams), {
            replace: true,
          })
        }
        leading={
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label className="text-[12px] font-medium text-muted-foreground">Dataset</Label>
            <Select value={dataset} onValueChange={(v) => setParam("dataset", v)}>
              <SelectTrigger aria-label="Dataset" className="h-9 bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {StatsDatasetOptions.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
        trailing={
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Period">
            {HistoricalPeriodPresetOptions.map((p) => (
              <Button
                key={p.id}
                type="button"
                size="sm"
                variant={activePreset === p.id ? "secondary" : "ghost"}
                aria-pressed={activePreset === p.id}
                onClick={() =>
                  onFilterChange({
                    date_from: p.months === null ? undefined : isoMonthsAgo(p.months),
                    date_to: undefined,
                  })
                }
              >
                {p.label}
              </Button>
            ))}
          </div>
        }
      />

      <Tabs value={view} onValueChange={(v) => setParam("view", v, false)} className="space-y-4">
        <div className="scrollbar-none -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
          <TabsList className="w-max">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="trend">Trend</TabsTrigger>
            <TabsTrigger value="winners">Winners &amp; buyers</TabsTrigger>
            <TabsTrigger value="records">Records</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="overview" className="mt-0">
          {statsGate(
            s && (
              <>
                <StatsKpiRow stats={s} loading={false} />
                <div className="grid gap-4 lg:grid-cols-3">
                  <ValueDistribution stats={s} />
                  <BudgetVsFinalPanel stats={s} />
                  <AwardRatePanel stats={s} />
                </div>
              </>
            ),
          )}
        </TabsContent>

        <TabsContent value="trend" className="mt-0">
          {statsGate(
            s && (
              <ChartCard
                title={metric === AnalyticsMetrics.COUNT ? "How often it is procured" : "Value procured over time"}
                description={`Monthly ${metric === AnalyticsMetrics.COUNT ? "number of" : "total value of"} ${dataset === StatsDatasets.CONTRACTS ? "signed contracts" : "award decisions"}`}
                table={{
                  columns: [
                    { key: "period", label: "Month" },
                    {
                      key: "count",
                      label: "Competitions",
                      format: "number",
                      align: "right",
                    },
                    {
                      key: "total",
                      label: "Total value",
                      format: "money",
                      align: "right",
                    },
                  ],
                  rows: timeline,
                }}
                actions={
                  <Select value={metric} onValueChange={(v) => setParam("metric", v, false)}>
                    <SelectTrigger className="h-8 w-[140px]" aria-label="Chart metric">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {AnalyticsMetricOptions.map((o) => (
                        <SelectItem key={o.id} value={o.id}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                }
                ariaDescription={`Timeline with ${timeline.length} months`}
              >
                {timeline.length ? (
                  <SimpleAreaChart data={timeline} xKey="period" yKey={metric === AnalyticsMetrics.COUNT ? "count" : "total"} format={metric === AnalyticsMetrics.COUNT ? "number" : "money"} color={CHART_COLORS[0]} />
                ) : (
                  <EmptyState icon={SearchX} title="No dated records" />
                )}
              </ChartCard>
            ),
          )}
        </TabsContent>

        <TabsContent value="winners" className="mt-0">
          {statsGate(
            s && (
              <div className="grid gap-4 lg:grid-cols-2">
                <WinningSuppliersPanel stats={s} />
                <RepeatBuyersPanel rows={buyers.data} loading={buyers.isPending} />
              </div>
            ),
          )}
        </TabsContent>

        <TabsContent value="records" className="mt-0">
          <section className="space-y-3" aria-label="Matching records">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-section-title inline-flex items-center gap-2 text-[18px] font-semibold">
                <ListFilter className="size-4 text-muted-foreground" aria-hidden /> Records
              </h2>
              {records.data && <span className="text-[13px] tabular-nums text-muted-foreground">{formatNumber(records.data.pagination.total)} matching</span>}
            </div>
            {records.isError ? (
              <EmptyState icon={AlertTriangle} title="Could not load records" description={records.error.message} action={<Button onClick={() => records.refetch()}>Try again</Button>} />
            ) : records.isPending ? (
              <TableSkeleton rows={8} />
            ) : recordRows.length === 0 ? (
              <div className="rounded-lg border border-border bg-card">
                <EmptyState icon={SearchX} title="No records match these filters" />
              </div>
            ) : (
              <div className={cn("transition-opacity", records.isFetching && "opacity-70")}>
                {dataset === StatsDatasets.CONTRACTS ? <ContractsTable rows={contracts.data?.data ?? []} cpvLabels={cpvLabels} /> : <AwardsTable rows={awards.data?.data ?? []} cpvLabels={cpvLabels} />}
              </div>
            )}
            {records.data && records.data.pagination.total > 0 && (
              <PaginationBar
                page={records.data.pagination.page}
                totalPages={records.data.pagination.total_pages}
                total={records.data.pagination.total}
                limit={records.data.pagination.limit}
                onPageChange={(p) => setParam("page", String(p), false)}
                onLimitChange={(l) => setParam("limit", String(l))}
              />
            )}
          </section>
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
};

export default HistoricalPage;
