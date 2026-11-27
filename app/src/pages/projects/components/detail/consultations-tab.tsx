import { useState, type FC } from "react";
import { Link } from "react-router-dom";
import { MessagesSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { StatusBadge } from "@/components/ui/status-badge";
import { DeadlineIndicator } from "@/components/ui/deadline-indicator";
import { DataUnavailable, Money } from "@/components/ui/data-unavailable";
import { useGetProjectConsultations } from "@/features/projects/hooks/use-projects";
import type { ProjectConsultationsQuery } from "@/features/projects/interfaces/projects.interfaces";
import { ConsultationStatusFilterOptions, ConsultationStatusFormOptions } from "@/config/constants/dropdowns/procurement/procurement-status-form.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { formatDate } from "@/lib/format";
import { Routes } from "@/routes/routes";

export const ConsultationsTab: FC<{ projectId: string }> = ({ projectId }) => {
  const [query, setQuery] = useState<ProjectConsultationsQuery>({ page: 1, limit: 25, order_by: "published_at" });
  const { data, isPending, isError, error, refetch } = useGetProjectConsultations(projectId, query);

  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-card-title">Public consultations</h2>
          <p className="text-[13px] text-muted-foreground">Early signals matching this project's CPV criteria — comment before the tender is published.</p>
        </div>
        <Select value={query.status ?? "all"} onValueChange={(v) => setQuery((q) => ({ ...q, page: 1, status: v === "all" ? undefined : v }))}>
          <SelectTrigger className="sm:w-[170px]" aria-label="Filter by status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ConsultationStatusFilterOptions.map((o) => (
              <SelectItem key={o.id} value={o.id}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </header>

      {isPending ? (
        <TableSkeleton rows={6} className="p-5" />
      ) : isError ? (
        <EmptyState icon={MessagesSquare} title="Could not load consultations" description={error.message} action={<Button variant="outline" onClick={() => refetch()}>Try again</Button>} />
      ) : !data.data.length ? (
        <EmptyState icon={MessagesSquare} title="No consultations found" description="Consultations are matched using the CPV categories in this project's criteria. Add CPV categories to see early signals here." />
      ) : (
        <>
          <div className="overflow-x-auto">
            <Table className="min-w-[760px]">
              <TableHeader className="bg-surface-soft">
                <TableRow>
                  <TableHead>Consultation</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Published</TableHead>
                  <TableHead>Comment deadline</TableHead>
                  <TableHead className="text-right">Est. value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="max-w-[420px]">
                      <Link to={Routes.consultations.detail(c.id)} className="line-clamp-2 font-medium hover:text-primary hover:underline" title={c.title}>
                        {c.title}
                      </Link>
                      <span className="block truncate text-caption text-muted-foreground">{c.authority?.name ?? c.authority_name ?? "Authority unavailable"}</span>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={c.status} label={getDropdownOptionLabel(ConsultationStatusFormOptions, c.status)} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums text-[13px]">{formatDate(c.published_at) ?? <DataUnavailable />}</TableCell>
                    <TableCell>
                      <DeadlineIndicator deadline={c.comment_deadline} closed={c.status !== "OPEN"} compact />
                    </TableCell>
                    <TableCell className="text-right">
                      <Money value={c.estimated_value} className="text-[13px]" />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="border-t border-border px-5 py-3">
            <PaginationBar page={data.pagination.page} totalPages={data.pagination.total_pages} total={data.pagination.total} limit={data.pagination.limit} onPageChange={(page) => setQuery((q) => ({ ...q, page }))} onLimitChange={(limit) => setQuery((q) => ({ ...q, page: 1, limit }))} />
          </div>
        </>
      )}
    </section>
  );
};
