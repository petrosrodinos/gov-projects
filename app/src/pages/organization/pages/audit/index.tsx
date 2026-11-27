import { useState, type FC } from "react";
import { History, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/empty-state";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { useGetAuditLogs } from "@/features/audit/hooks/use-audit";
import type { AuditLog } from "@/features/audit/interfaces/audit.interfaces";
import { hasOrgRole } from "@/features/organizations/interfaces/organizations.interfaces";
import { useOrganizationStore } from "@/stores/organization";
import { AuditActionFilterOptions, AuditEntityTypeOptions, getAuditActionLabel } from "@/config/constants/dropdowns/users/audit-action.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { formatDateTime, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { OrganizationNav } from "../../components/organization-nav";

const formatValue = (v: unknown): string => {
  if (v === null || v === undefined) return "—";
  if (Array.isArray(v)) return v.map(formatValue).join(", ");
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
};

/** "role: MEMBER → ADMIN · email: …" — compact, truncated metadata summary. */
const metadataSummary = (m: AuditLog["metadata"]): string | null => {
  if (!m || typeof m !== "object") return null;
  const entries = Object.entries(m).filter(([, v]) => v !== undefined && v !== null && v !== "");
  if (!entries.length) return null;
  return entries
    .slice(0, 4)
    .map(([k, v]) => `${k.replace(/_/g, " ")}: ${formatValue(v)}`)
    .join(" · ");
};

const OrganizationAuditPage: FC = () => {
  const role = useOrganizationStore((s) => s.role);
  const orgName = useOrganizationStore((s) => s.organizationName);
  const isAdmin = hasOrgRole(role, "ADMIN");
  const [action, setAction] = useState("all");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const { data, isPending, isError, error, refetch, isFetching } = useGetAuditLogs({ page, limit, action: action === "all" ? undefined : action }, isAdmin);

  return (
    <PageContainer className="max-w-6xl">
      <PageHeader title="Audit log" overline={orgName ?? "Organization"} description="An append-only record of important actions in this organization." />
      <OrganizationNav />

      {!isAdmin ? (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState icon={Lock} title="Admins only" description="The audit log is visible to organization admins and owners. Ask an admin if you need to review activity." />
        </div>
      ) : (
        <section className="rounded-lg border border-border bg-card">
          <header className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-card-title">Activity</h2>
            <Select
              value={action}
              onValueChange={(v) => {
                setAction(v);
                setPage(1);
              }}
            >
              <SelectTrigger className="sm:w-[220px]" aria-label="Filter by action">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {AuditActionFilterOptions.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </header>
          {isPending ? (
            <TableSkeleton rows={8} className="p-4" />
          ) : isError ? (
            <EmptyState icon={History} title="Could not load the audit log" description={error.message} action={<Button variant="outline" onClick={() => refetch()}>Try again</Button>} />
          ) : !data.data.length ? (
            <EmptyState icon={History} title="No activity recorded" description={action === "all" ? "Actions such as project changes and member updates will appear here." : "No actions of this type yet."} />
          ) : (
            <div className={cn(isFetching && "opacity-70 transition-opacity")}>
              <div className="overflow-x-auto">
                <Table className="min-w-[820px]">
                  <TableHeader className="bg-surface-soft">
                    <TableRow>
                      <TableHead>Action</TableHead>
                      <TableHead>User</TableHead>
                      <TableHead>Entity</TableHead>
                      <TableHead>Details</TableHead>
                      <TableHead className="text-right">Time</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.data.map((log) => {
                      const summary = metadataSummary(log.metadata);
                      return (
                        <TableRow key={log.id}>
                          <TableCell>
                            <span className="font-medium">{getAuditActionLabel(log.action)}</span>
                            <span className="font-code block text-[11px] text-muted-foreground">{log.action}</span>
                          </TableCell>
                          <TableCell className="max-w-[200px]">
                            {log.user ? (
                              <>
                                <span className="block truncate text-[13px]">{log.user.full_name ?? log.user.email}</span>
                                {log.user.full_name && <span className="block truncate text-caption text-muted-foreground">{log.user.email}</span>}
                              </>
                            ) : (
                              <span className="text-[13px] italic text-muted-foreground">System</span>
                            )}
                          </TableCell>
                          <TableCell className="text-[13px]">
                            {log.entity_type ? getDropdownOptionLabel(AuditEntityTypeOptions, log.entity_type) : "—"}
                            {log.entity_id && <span className="font-code block text-[11px] text-muted-foreground" title={log.entity_id}>{log.entity_id.slice(0, 8)}</span>}
                          </TableCell>
                          <TableCell className="max-w-[320px]">
                            {summary ? (
                              <span className="line-clamp-2 break-words text-[13px] text-body" title={summary}>
                                {summary}
                              </span>
                            ) : (
                              <span className="text-[13px] text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-right">
                            <span className="block text-[13px] tabular-nums">{formatDateTime(log.created_at)}</span>
                            <span className="block text-caption text-muted-foreground">{formatRelative(log.created_at)}</span>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <div className="border-t border-border px-4 py-3">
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
              </div>
            </div>
          )}
        </section>
      )}
    </PageContainer>
  );
};

export default OrganizationAuditPage;
