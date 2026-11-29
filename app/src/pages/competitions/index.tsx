import { useMemo, type FC } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { BarChart3, SearchX } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { CompetitionDatasetOptions, HistoricalSortOptions } from "@/config/constants/dropdowns/market/market-form.options";
import { CompetitionDatasetFlowNote, getCompetitionDatasetDescription } from "@/config/constants/dropdowns/market/competition-dataset-description.options";
import { InfoTip } from "@/components/ui/info-tip";
import { formatNumber } from "@/lib/format";
import { Routes } from "@/routes/routes";
import { useCpvLabels } from "@/features/reference/hooks/use-reference";
import { useGetHistoricalAwards, useGetHistoricalContracts, useGetHistoricalPayments } from "@/features/historical/hooks/use-historical";
import { applyHistoricalFilterPatch, clearHistoricalFilters, parseHistoricalFilters, parseHistoricalSort, toHistoricalQuery } from "@/features/historical/utils/historical-query.utils";
import { CompetitionDatasets, type CompetitionDataset, type HistoricalFilters } from "@/features/historical/interfaces/historical.interfaces";
import { HistoricalFilterBar } from "./components/historical-filter-bar";
import { AwardsTable, ContractsTable, PaymentsTable } from "./components/records-tables";

const parseTab = (v: string | null): CompetitionDataset => ((Object.values(CompetitionDatasets) as string[]).includes(v ?? "") ? (v as CompetitionDataset) : CompetitionDatasets.AWARDS);

const CompetitionsPage: FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = parseTab(searchParams.get("tab"));
  const filters = useMemo(() => parseHistoricalFilters(searchParams), [searchParams]);
  const sort = parseHistoricalSort(searchParams.get("sort"));
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const limit = [25, 50, 100].includes(Number(searchParams.get("limit"))) ? Number(searchParams.get("limit")) : 25;
  const query = useMemo(() => toHistoricalQuery(filters, { page, limit, sort }), [filters, page, limit, sort]);

  const awards = useGetHistoricalAwards(query, tab === CompetitionDatasets.AWARDS);
  const contracts = useGetHistoricalContracts(query, tab === CompetitionDatasets.CONTRACTS);
  const payments = useGetHistoricalPayments(query, tab === CompetitionDatasets.PAYMENTS);
  const active = tab === CompetitionDatasets.AWARDS ? awards : tab === CompetitionDatasets.CONTRACTS ? contracts : payments;
  const rows: { cpv_codes: string[] }[] = useMemo(() => active.data?.data ?? [], [active.data]);
  const pagination = active.data?.pagination;
  const { data: cpvLabels } = useCpvLabels(useMemo(() => Array.from(new Set(rows.flatMap((r) => r.cpv_codes.slice(0, 2)))), [rows]));

  const setParam = (key: string, value: string | null, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    if (value === null) next.delete(key);
    else next.set(key, value);
    if (resetPage) next.delete("page");
    setSearchParams(next, { replace: key === "page" ? false : true });
  };
  const onFilterChange = (patch: Partial<HistoricalFilters>) => setSearchParams(applyHistoricalFilterPatch(searchParams, patch), { replace: true });

  const historicalLink = useMemo(() => {
    const next = new URLSearchParams(searchParams);
    ["tab", "page", "limit", "sort"].forEach((k) => next.delete(k));
    const qs = next.toString();
    return qs ? `${Routes.historical}?${qs}` : Routes.historical;
  }, [searchParams]);

  return (
    <PageContainer>
      <PageHeader
        title="Competitions"
        description="Explore published award decisions, signed contracts and recorded payments from official sources."
        actions={
          <Button variant="outline" asChild>
            <Link to={historicalLink}>
              <BarChart3 /> Analyse in Historical Intelligence
            </Link>
          </Button>
        }
      />

      <div className="space-y-2">
        <Tabs value={tab} onValueChange={(v) => setParam("tab", v)}>
          <TabsList>
            {CompetitionDatasetOptions.map((o) => (
              <span key={o.id} className="inline-flex items-center rounded-md transition-all has-[[data-state=active]]:bg-background has-[[data-state=active]]:shadow">
                <TabsTrigger value={o.id} className="pr-1.5 data-[state=active]:bg-transparent data-[state=active]:shadow-none">
                  {o.label}
                </TabsTrigger>
                <InfoTip label={`What are ${o.label.toLowerCase()}?`} className="mr-2.5">
                  {getCompetitionDatasetDescription(o.id)}
                </InfoTip>
              </span>
            ))}
          </TabsList>
        </Tabs>
        <p className="max-w-3xl text-caption text-muted-foreground">
          {getCompetitionDatasetDescription(tab)} <span className="text-muted-foreground/80">{CompetitionDatasetFlowNote}</span>
        </p>
      </div>

      <HistoricalFilterBar
        filters={filters}
        onChange={onFilterChange}
        onClear={() => setSearchParams(clearHistoricalFilters(searchParams), { replace: true })}
        trailing={
          <>
            {pagination && (
              <span className="hidden text-[13px] tabular-nums text-muted-foreground sm:inline" aria-live="polite">
                {formatNumber(pagination.total)} records
              </span>
            )}
            <Select value={sort} onValueChange={(v) => setParam("sort", v)}>
              <SelectTrigger className="h-8 w-[150px] bg-card" aria-label="Sort records">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {HistoricalSortOptions.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        }
      />

      {active.isError ? (
        <EmptyState icon={SearchX} title="Could not load records" description={active.error.message} action={<Button onClick={() => active.refetch()}>Try again</Button>} />
      ) : active.isPending ? (
        <TableSkeleton rows={10} />
      ) : rows.length === 0 ? (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState icon={SearchX} title="No records match these filters" description="Try widening the date range, removing a CPV code or clearing the keyword." />
        </div>
      ) : (
        <div className={active.isFetching ? "opacity-70 transition-opacity" : "transition-opacity"} aria-busy={active.isFetching}>
          {tab === CompetitionDatasets.AWARDS && <AwardsTable rows={awards.data?.data ?? []} cpvLabels={cpvLabels} />}
          {tab === CompetitionDatasets.CONTRACTS && <ContractsTable rows={contracts.data?.data ?? []} cpvLabels={cpvLabels} />}
          {tab === CompetitionDatasets.PAYMENTS && <PaymentsTable rows={payments.data?.data ?? []} cpvLabels={cpvLabels} />}
        </div>
      )}

      {pagination && pagination.total > 0 && (
        <PaginationBar
          page={pagination.page}
          totalPages={pagination.total_pages}
          total={pagination.total}
          limit={pagination.limit}
          onPageChange={(p) => setParam("page", String(p), false)}
          onLimitChange={(l) => setParam("limit", String(l))}
        />
      )}
      {tab === CompetitionDatasets.PAYMENTS && <p className="text-caption text-muted-foreground">Value range and procedure filters do not apply to payment records.</p>}
    </PageContainer>
  );
};

export default CompetitionsPage;
