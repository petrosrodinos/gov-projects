import { useRef, useState, type FC } from "react";
import { AiUsageLogSheet } from "@/components/ui/ai-usage-log-sheet";
import { AiUsageLogTable } from "@/components/ui/ai-usage-log-table";
import { AiUsageReport } from "@/components/ui/ai-usage-report";
import { AiUsageWindowFilterOptions } from "@/config/constants/dropdowns/ai-usage/ai-usage-window-filter.options";
import { useExportAiUsageLogs, useGetAiUsageFacets, useGetAiUsageLog, useGetAiUsageLogs, useGetAiUsageReport } from "@/features/ai-usage/hooks/use-ai-usage";
import { AiUsageScopes, AiUsageWindows, type AiUsageLog, type AiUsageLogFilters } from "@/features/ai-usage/interfaces/ai-usage.interfaces";
import { useAiUsageLogQuery } from "@/hooks/use-ai-usage-log-query";
import { cn } from "@/lib/utils";
import { AdminPageShell } from "@/pages/admin/components/admin-page-shell";
import { QueryError } from "@/pages/admin/components/admin-ui";
import { FilterSelect } from "@/pages/admin/components/filter-select";

const SCOPE = AiUsageScopes.PLATFORM;

const AdminAiUsagePage: FC = () => {
  const [days, setDays] = useState<number>(AiUsageWindows.MONTH);
  const [selected, setSelected] = useState<AiUsageLog | null>(null);
  const tableRef = useRef<HTMLDivElement>(null);
  const { query, filters, update } = useAiUsageLogQuery();

  const report = useGetAiUsageReport(SCOPE, days);
  const logs = useGetAiUsageLogs(SCOPE, query);
  const facets = useGetAiUsageFacets(SCOPE);
  const detail = useGetAiUsageLog(SCOPE, selected?.id ?? null);
  const exportLogs = useExportAiUsageLogs(SCOPE);

  const drillDown = (filter: Partial<AiUsageLogFilters>) => {
    update({ feature: undefined, model: undefined, organization_id: undefined, user_id: undefined, ...filter, page: 1 });
    tableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <AdminPageShell
      title="AI usage"
      description="Model calls, spend and token consumption across every organization — with the full per-call record."
      actions={<FilterSelect ariaLabel="Report window" value={String(days)} options={AiUsageWindowFilterOptions} onChange={(v) => setDays(Number(v))} className="sm:w-[160px]" />}
    >
      {report.isError ? (
        <QueryError message={report.error.message} onRetry={() => report.refetch()} />
      ) : (
        <div className={cn("transition-opacity", report.isFetching && !report.isPending && "opacity-80")}>
          <AiUsageReport report={report.data} loading={report.isPending} scope={SCOPE} onDrillDown={drillDown} />
        </div>
      )}

      <div ref={tableRef} className="scroll-mt-20">
        <AiUsageLogTable
          scope={SCOPE}
          query={query}
          onQueryChange={update}
          data={logs.data}
          loading={logs.isPending}
          fetching={logs.isFetching}
          error={logs.isError ? logs.error.message : null}
          onRetry={() => logs.refetch()}
          facets={facets.data}
          onExport={() => exportLogs.mutate(filters)}
          exporting={exportLogs.isPending}
          onSelect={setSelected}
          selectedId={selected?.id}
        />
      </div>

      <AiUsageLogSheet log={detail.data ?? selected} loading={detail.isPending && !selected} open={!!selected} onOpenChange={(open) => !open && setSelected(null)} showOrganization />
    </AdminPageShell>
  );
};

export default AdminAiUsagePage;
