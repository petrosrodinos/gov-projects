import { useState, type FC } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, FileText, MoreHorizontal, Search, Trash2 } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { StatusBadge } from "@/components/ui/status-badge";
import { Money } from "@/components/ui/data-unavailable";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import { ProposalStatusFilterOptions } from "@/config/constants/dropdowns/proposals/proposal-status-form.options";
import { formatDate, formatRelative } from "@/lib/format";
import { Routes } from "@/routes/routes";
import { useOrganizationStore } from "@/stores/organization";
import { hasOrgRole, OrgRoles } from "@/features/organizations/interfaces/organizations.interfaces";
import { useAuthStore } from "@/stores/auth";
import { useDeleteProposal, useGetProposals } from "@/features/proposals/hooks/use-proposals";
import { ProposalStatuses, type ProposalListItem, type ProposalStatus } from "@/features/proposals/interfaces/proposals.interfaces";
import { ProposalStatusBadge } from "./components/proposal-status-badge";

const isStatus = (v: string | null): v is ProposalStatus => !!v && (Object.values(ProposalStatuses) as string[]).includes(v);

const ProposalsPage: FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const statusParam = searchParams.get("status");
  const status = isStatus(statusParam) ? statusParam : undefined;
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const limit = [25, 50, 100].includes(Number(searchParams.get("limit"))) ? Number(searchParams.get("limit")) : 25;
  const { data, isPending, isError, error, refetch, isFetching } = useGetProposals({ status, page, limit });
  const role = useOrganizationStore((s) => s.role);
  const userEmail = useAuthStore((s) => s.email);
  const deleteProposal = useDeleteProposal();
  const [deleting, setDeleting] = useState<ProposalListItem | null>(null);

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (value === null) next.delete(key);
    else next.set(key, value);
    if (key !== "page") next.delete("page");
    setSearchParams(next, { replace: key !== "page" });
  };

  const canDelete = (p: ProposalListItem) => hasOrgRole(role, OrgRoles.ADMIN) || (!!userEmail && p.created_by.email === userEmail);
  const rows = data?.data ?? [];

  return (
    <PageContainer>
      <PageHeader
        title="Proposals"
        description="AI-assisted proposal drafts for your tracked opportunities. Proposals start from an opportunity."
        actions={
          <Button variant="outline" asChild>
            <Link to={Routes.opportunities.root}>
              <Search /> Find an opportunity
            </Link>
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Select value={status ?? "all"} onValueChange={(v) => setParam("status", v === "all" ? null : v)}>
          <SelectTrigger className="h-9 w-[180px] bg-card" aria-label="Filter by status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ProposalStatusFilterOptions.map((o) => (
              <SelectItem key={o.id} value={o.id}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isError ? (
        <EmptyState icon={AlertTriangle} title="Could not load proposals" description={error.message} action={<Button onClick={() => refetch()}>Try again</Button>} />
      ) : isPending ? (
        <TableSkeleton rows={6} />
      ) : rows.length === 0 ? (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState
            icon={FileText}
            title={status ? "No proposals with this status" : "No proposals yet"}
            description={status ? "Choose another status to see more proposals." : "Open an opportunity and choose “Generate proposal” to create an AI-assisted draft you can edit, version and export."}
            action={
              !status && (
                <Button asChild>
                  <Link to={Routes.opportunities.root}>Browse opportunities</Link>
                </Button>
              )
            }
          />
        </div>
      ) : (
        <div className={isFetching ? "overflow-x-auto rounded-lg border border-border bg-card opacity-70" : "overflow-x-auto rounded-lg border border-border bg-card"}>
          <Table className="text-[13px]">
            <TableHeader>
              <TableRow>
                <TableHead className="bg-surface-soft">Proposal</TableHead>
                <TableHead className="bg-surface-soft">Status</TableHead>
                <TableHead className="bg-surface-soft">Opportunity</TableHead>
                <TableHead className="bg-surface-soft text-right">Version</TableHead>
                <TableHead className="bg-surface-soft text-right">Price (excl. VAT)</TableHead>
                <TableHead className="bg-surface-soft">Created by</TableHead>
                <TableHead className="bg-surface-soft">Updated</TableHead>
                <TableHead className="w-10 bg-surface-soft">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <Link to={Routes.proposals.detail(p.id)} className="line-clamp-2 min-w-[200px] max-w-[360px] font-medium text-foreground hover:underline" title={p.title}>
                      {p.title}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <ProposalStatusBadge status={p.status} />
                  </TableCell>
                  <TableCell>
                    <div className="flex min-w-[200px] max-w-[320px] flex-col gap-1">
                      <StatusBadge status={p.opportunity.status} className="w-fit" />
                      <Link to={Routes.opportunities.detail(p.opportunity.id)} className="line-clamp-2 text-primary hover:underline" title={p.opportunity.title}>
                        {p.opportunity.title}
                      </Link>
                    </div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">v{p.current_version}</TableCell>
                  <TableCell className="text-right">{p.price !== null ? <Money value={p.price} className="whitespace-nowrap" /> : <span className="text-caption italic text-muted-foreground">Not set</span>}</TableCell>
                  <TableCell className="whitespace-nowrap">{p.created_by.full_name ?? p.created_by.email}</TableCell>
                  <TableCell className="whitespace-nowrap tabular-nums" title={formatDate(p.updated_at) ?? undefined}>
                    {formatRelative(p.updated_at)}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="size-8" aria-label={`Actions for ${p.title}`}>
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild>
                          <Link to={Routes.proposals.detail(p.id)}>Open workspace</Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link to={Routes.opportunities.detail(p.opportunity.id)}>View opportunity</Link>
                        </DropdownMenuItem>
                        {canDelete(p) && (
                          <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setDeleting(p)}>
                            <Trash2 /> Delete
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {data && data.pagination.total > 0 && (
        <PaginationBar page={data.pagination.page} totalPages={data.pagination.total_pages} total={data.pagination.total} limit={data.pagination.limit} onPageChange={(p) => setParam("page", String(p))} onLimitChange={(l) => setParam("limit", String(l))} />
      )}

      <ConfirmationDialog
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete proposal?"
        description={`“${deleting?.title ?? ""}” and all its versions and attachments will be permanently deleted. This cannot be undone.`}
        confirmText="Delete"
        variant="destructive"
        isLoading={deleteProposal.isPending}
        onConfirm={() => deleting && deleteProposal.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
      />
    </PageContainer>
  );
};

export default ProposalsPage;
