import { useRef, useState, type FC } from "react";
import { Lock } from "lucide-react";
import { AiQuotaMeter } from "@/components/ui/ai-quota-meter";
import { AiUsageLogSheet } from "@/components/ui/ai-usage-log-sheet";
import { AiUsageLogTable } from "@/components/ui/ai-usage-log-table";
import { AiUsageReport } from "@/components/ui/ai-usage-report";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AiUsageWindowFilterOptions } from "@/config/constants/dropdowns/ai-usage/ai-usage-window-filter.options";
import { useExportAiUsageLogs, useGetAiQuota, useGetAiUsageFacets, useGetAiUsageLog, useGetAiUsageLogs, useGetAiUsageReport } from "@/features/ai-usage/hooks/use-ai-usage";
import { AiUsageScopes, AiUsageWindows, type AiUsageLog, type AiUsageLogFilters } from "@/features/ai-usage/interfaces/ai-usage.interfaces";
import { hasOrgRole } from "@/features/organizations/interfaces/organizations.interfaces";
import { useAiUsageLogQuery } from "@/hooks/use-ai-usage-log-query";
import { cn } from "@/lib/utils";
import { useOrganizationStore } from "@/stores/organization";
import { OrganizationNav } from "../../components/organization-nav";

const SCOPE = AiUsageScopes.ORGANIZATION;

/** The organization's own AI usage: monthly limits for everyone; report, records and export for admins. */
const OrganizationAiUsagePage: FC = () => {
  const role = useOrganizationStore((s) => s.role);
  const orgName = useOrganizationStore((s) => s.organizationName);
  const isAdmin = hasOrgRole(role, "ADMIN");
  const [days, setDays] = useState<number>(AiUsageWindows.MONTH);
  const [selected, setSelected] = useState<AiUsageLog | null>(null);
  const tableRef = useRef<HTMLDivElement>(null);
  const { query, filters, update } = useAiUsageLogQuery();

  const quota = useGetAiQuota(!isAdmin);
  const report = useGetAiUsageReport(SCOPE, days, isAdmin);
  const logs = useGetAiUsageLogs(SCOPE, query, isAdmin);
  const facets = useGetAiUsageFacets(SCOPE, isAdmin);
  const detail = useGetAiUsageLog(SCOPE, isAdmin ? (selected?.id ?? null) : null);
  const exportLogs = useExportAiUsageLogs(SCOPE);

  const drillDown = (filter: Partial<AiUsageLogFilters>) => {
    update({ feature: undefined, model: undefined, user_id: undefined, ...filter, page: 1 });
    tableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <PageContainer className="max-w-6xl">
      <PageHeader
        title="AI usage"
        overline={orgName ?? "Organization"}
        documentTitle="AI usage"
        description="What AI features your team used, what they cost and how close you are to the monthly limits."
        actions={
          isAdmin && (
            <Select value={String(days)} onValueChange={(v) => setDays(Number(v))}>
              <SelectTrigger className="h-9 w-full sm:w-[160px]" aria-label="Report window">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {AiUsageWindowFilterOptions.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )
        }
      />
      <OrganizationNav />

      {/* Admins get the quota inside the report payload; members load it on its own. */}
      <AiQuotaMeter quota={isAdmin ? report.data?.quota : quota.data} loading={isAdmin ? report.isPending : quota.isPending} />

      {!isAdmin ? (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState icon={Lock} title="Detailed usage is for admins" description="Organization owners and admins can see the cost breakdown and every AI call. Ask an admin if you need a report." />
        </div>
      ) : (
        <>
          {report.isError ? (
            <div className="rounded-lg border border-border bg-card">
              <EmptyState icon={Lock} title="Could not load AI usage" description={report.error.message} action={<Button variant="outline" onClick={() => report.refetch()}>Try again</Button>} />
            </div>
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

          <AiUsageLogSheet log={detail.data ?? selected} loading={detail.isPending && !selected} open={!!selected} onOpenChange={(open) => !open && setSelected(null)} />
        </>
      )}
    </PageContainer>
  );
};

export default OrganizationAiUsagePage;
