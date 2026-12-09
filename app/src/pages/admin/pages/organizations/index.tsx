import { useState, type FC } from "react";
import { Link } from "react-router-dom";
import { BarChart3, Building2, Gauge, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import { CountryOptions } from "@/config/constants/dropdowns/country.options";
import { useDeleteAdminOrganization, useGetAdminOrganizations } from "@/features/admin/hooks/use-admin";
import type { AdminOrganization } from "@/features/admin/interfaces/admin.interfaces";
import { formatDate, formatUsd } from "@/lib/format";
import { Routes } from "@/routes/routes";
import { cn } from "@/lib/utils";
import { AdminPageShell } from "@/pages/admin/components/admin-page-shell";
import { Never, QueryError, TableCard } from "@/pages/admin/components/admin-ui";
import { SearchInput } from "@/pages/admin/components/search-input";
import { useDebouncedValue } from "@/pages/admin/hooks/use-debounced-value";
import { formatInt } from "@/pages/admin/utils/admin-format.utils";
import { AiLimitsDialog } from "./components/ai-limits-dialog";

/** Month-to-date share of the tighter limit (null when unlimited). */
const limitShare = (o: AdminOrganization): number | null => {
  const shares = [o.ai_monthly_budget !== null ? (o.ai_monthly_budget > 0 ? (o.ai_month_cost / o.ai_monthly_budget) * 100 : 100) : null, o.ai_monthly_call_limit !== null ? (o.ai_monthly_call_limit > 0 ? (o.ai_month_calls / o.ai_monthly_call_limit) * 100 : 100) : null].filter((v): v is number => v !== null);
  return shares.length ? Math.max(...shares) : null;
};

const countryLabel = (code: string | null) => (code ? (CountryOptions.find((c) => c.value === code)?.label ?? code) : null);

const AdminOrganizationsPage: FC = () => {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [limitsFor, setLimitsFor] = useState<AdminOrganization | null>(null);
  const [deleting, setDeleting] = useState<AdminOrganization | null>(null);
  const deleteOrganization = useDeleteAdminOrganization();
  const debouncedSearch = useDebouncedValue(search.trim());

  const { data, isPending, isError, error, refetch, isFetching } = useGetAdminOrganizations({ page, limit, search: debouncedSearch || undefined });

  return (
    <AdminPageShell title="Organizations" description="Every tenant on the platform with member, project and proposal counts, AI spend this month and AI limits.">
      <div className="flex flex-col gap-2 rounded-lg border border-border bg-surface-soft p-3 sm:flex-row sm:items-center">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search organizations by name"
          label="Search organizations"
        />
      </div>

      {isPending ? (
        <TableSkeleton rows={10} />
      ) : isError ? (
        <QueryError message={error.message} onRetry={() => refetch()} />
      ) : (
        <TableCard
          footer={
            data.pagination.total > 0 && (
              <PaginationBar
                page={data.pagination.page}
                totalPages={data.pagination.total_pages}
                total={data.pagination.total}
                limit={data.pagination.limit}
                onPageChange={setPage}
                onLimitChange={(l) => {
                  setLimit(l);
                  setPage(1);
                }}
              />
            )
          }
        >
          {data.data.length === 0 ? (
            <EmptyState icon={Building2} title={debouncedSearch ? "No organizations match your search" : "No organizations yet"} description={debouncedSearch ? "Try a different name." : undefined} />
          ) : (
            <Table className={cn("min-w-[1040px]", isFetching && "opacity-90")}>
              <TableHeader className="bg-surface-soft">
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Slug</TableHead>
                  <TableHead>Country</TableHead>
                  <TableHead className="text-right">Members</TableHead>
                  <TableHead className="text-right">Projects</TableHead>
                  <TableHead className="text-right">Proposals</TableHead>
                  <TableHead className="text-right whitespace-nowrap">AI this month</TableHead>
                  <TableHead>AI limits</TableHead>
                  <TableHead className="text-right">Created</TableHead>
                  <TableHead className="w-[1%]">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.map((org) => (
                  <TableRow key={org.id}>
                    <TableCell className="max-w-[320px] text-[13px] font-medium">
                      <span className="line-clamp-2" title={org.name}>
                        {org.name}
                      </span>
                    </TableCell>
                    <TableCell className="font-mono text-[12px] text-muted-foreground">{org.slug}</TableCell>
                    <TableCell className="text-[13px]">{countryLabel(org.country_code) ?? <Never label="Not set" />}</TableCell>
                    <TableCell className="text-right text-[13px] tabular-nums">{formatInt(org._count.memberships)}</TableCell>
                    <TableCell className="text-right text-[13px] tabular-nums">{formatInt(org._count.projects)}</TableCell>
                    <TableCell className="text-right text-[13px] tabular-nums">{formatInt(org._count.proposals)}</TableCell>
                    <TableCell className="text-right text-[13px] tabular-nums whitespace-nowrap">
                      <span className={cn("block", org.ai_month_cost > 0 && "text-ai")}>{formatUsd(org.ai_month_cost)}</span>
                      <span className="block text-caption text-muted-foreground">{formatInt(org.ai_month_calls)} calls</span>
                    </TableCell>
                    <TableCell className="text-[13px] whitespace-nowrap">
                      {(() => {
                        const pct = limitShare(org);
                        if (pct === null) return <Never label="Unlimited" />;
                        return (
                          <>
                            <span className="block tabular-nums">
                              {[org.ai_monthly_budget !== null && formatUsd(org.ai_monthly_budget), org.ai_monthly_call_limit !== null && `${formatInt(org.ai_monthly_call_limit)} calls`].filter(Boolean).join(" · ")}
                            </span>
                            <span className={cn("block text-caption tabular-nums", pct >= 100 ? "text-danger" : pct >= 80 ? "text-warning" : "text-muted-foreground")}>{pct >= 100 ? "Limit reached" : `${pct.toFixed(0)}% used`}</span>
                          </>
                        );
                      })()}
                    </TableCell>
                    <TableCell className="text-right text-[13px] tabular-nums whitespace-nowrap">{formatDate(org.created_at)}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" asChild>
                          <Link to={`${Routes.admin.aiUsage}?organization_id=${org.id}`} aria-label={`AI usage records for ${org.name}`}>
                            <BarChart3 /> Usage
                          </Link>
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setLimitsFor(org)} aria-label={`Edit AI limits for ${org.name}`}>
                          <Gauge /> Limits
                        </Button>
                        <Button variant="ghost" size="sm" className="text-danger hover:text-danger" onClick={() => setDeleting(org)} aria-label={`Delete ${org.name}`}>
                          <Trash2 /> Delete
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TableCard>
      )}
      <AiLimitsDialog organization={limitsFor} onClose={() => setLimitsFor(null)} />
      <ConfirmationDialog
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        title={`Permanently delete ${deleting?.name ?? "this organization"}?`}
        description="This deletes the organization with all its members' access, projects, proposals, analyses, tasks, notifications and uploaded files (including files in cloud storage). This cannot be undone."
        confirmText="Delete permanently"
        variant="destructive"
        isLoading={deleteOrganization.isPending}
        onConfirm={() => deleting && deleteOrganization.mutate(deleting.id, { onSettled: () => setDeleting(null) })}
      />
    </AdminPageShell>
  );
};

export default AdminOrganizationsPage;
