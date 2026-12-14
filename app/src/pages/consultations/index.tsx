import { useCallback, useEffect, useMemo, useState, type FC } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, Bookmark, ExternalLink, MessagesSquare, Search } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CpvPicker } from "@/components/ui/cpv-picker";
import { CpvTagList } from "@/components/ui/cpv-tag";
import { StatusBadge } from "@/components/ui/status-badge";
import { DeadlineIndicator } from "@/components/ui/deadline-indicator";
import { Money } from "@/components/ui/data-unavailable";
import { EmptyState } from "@/components/ui/empty-state";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { CardGridSkeleton, TableSkeleton } from "@/components/ui/table-skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Routes } from "@/routes/routes";
import { formatDate, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { ConsultationStatusFilterOptions, ConsultationStatusFormOptions } from "@/config/constants/dropdowns/procurement/procurement-status-form.options";
import { ConsultationSortOptions } from "@/config/constants/dropdowns/procurement/opportunity-filter.options";
import { useGetConsultations } from "@/features/consultations/hooks/use-consultations";
import { useGetProjects } from "@/features/projects/hooks/use-projects";
import { useCpvLabels } from "@/features/reference/hooks/use-reference";
import type { ConsultationListItem, ConsultationQuery } from "@/features/consultations/interfaces/consultations.interfaces";
import { SaveItemButton } from "@/features/saved-items/components/save-item-button";
import { officialHref } from "@/lib/official-link.utils";

const DEFAULT_STATUS = "OPEN";
const csv = (v: string | null) => (v ? v.split(",").filter(Boolean) : []);

const statusLabel = (s: string) => getDropdownOptionLabel(ConsultationStatusFormOptions, s);

const ConsultationCard: FC<{ c: ConsultationListItem; labels?: Record<string, string> }> = ({ c, labels }) => (
  <article className="space-y-2 rounded-lg border border-border bg-card p-4">
    <div className="flex flex-wrap items-center gap-2">
      <StatusBadge status={c.status} label={statusLabel(c.status)} />
      <DeadlineIndicator deadline={c.comment_deadline} closed={c.status !== "OPEN"} compact />
    </div>
    <Link to={Routes.consultations.detail(c.id)} className="text-card-title line-clamp-2 text-foreground hover:text-primary hover:underline">
      {c.title}
    </Link>
    <p className="truncate text-[13px] text-muted-foreground">{c.authority?.name ?? c.authority_name ?? "Authority not provided"}</p>
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <Money value={c.estimated_value} className="text-sm font-semibold" />
      <CpvTagList codes={c.cpv_codes} labels={labels} />
    </div>
    <SaveItemButton type="consultation" id={c.id} saved={c.is_saved} className="-ml-2" />
  </article>
);

const ConsultationsPage: FC = () => {
  const [sp, setSp] = useSearchParams();
  const statusParam = sp.get("status");
  const status = statusParam === null ? DEFAULT_STATUS : statusParam === "any" ? "all" : statusParam;
  const q = sp.get("q") ?? "";
  const projectId = sp.get("project_id") ?? undefined;
  const savedOnly = sp.get("saved") === "true";
  const cpv = csv(sp.get("cpv"));
  const orderBy = (sp.get("order_by") === "deadline" ? "deadline" : "published_at") as ConsultationQuery["order_by"];
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const limit = [25, 50, 100].includes(Number(sp.get("limit"))) ? Number(sp.get("limit")) : 25;

  const set = useCallback(
    (patch: Record<string, string | undefined>, keepPage = false) =>
      setSp(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(patch).forEach(([k, v]) => (v === undefined || v === "" ? next.delete(k) : next.set(k, v)));
          if (!keepPage && !("page" in patch)) next.delete("page");
          return next;
        },
        { replace: true },
      ),
    [setSp],
  );

  const [draft, setDraft] = useState(q);
  useEffect(() => setDraft(q), [q]);
  useEffect(() => {
    if (draft === q) return;
    const t = setTimeout(() => set({ q: draft.trim() || undefined }), 350);
    return () => clearTimeout(t);
  }, [draft, q, set]);

  const query = useMemo<ConsultationQuery>(() => ({ q: q || undefined, status: status === "all" ? undefined : [status], project_id: projectId, saved: savedOnly || undefined, cpv, order_by: orderBy, page, limit }), [q, status, projectId, savedOnly, cpv.join(","), orderBy, page, limit]); // eslint-disable-line react-hooks/exhaustive-deps
  const { data, isPending, isError, error, refetch } = useGetConsultations(query);
  const { data: projects = [] } = useGetProjects();
  const codes = useMemo(() => Array.from(new Set([...cpv, ...(data?.data ?? []).flatMap((c) => c.cpv_codes.slice(0, 2))])), [data, cpv]);
  const { data: labels } = useCpvLabels(codes);
  const items = data?.data ?? [];
  const hasFilters = !!q || status !== DEFAULT_STATUS || !!projectId || savedOnly || cpv.length > 0;

  return (
    <PageContainer>
      <PageHeader title="Consultations" description="Preliminary market consultations — early signals of upcoming procurement. Comment before the deadline to shape the tender." />

      <div className="space-y-3 rounded-lg border border-border bg-surface-soft p-3">
        <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center">
          <div className="relative min-w-0 md:min-w-[260px] md:flex-1">
            <Label htmlFor="consultation-search" className="sr-only">
              Search consultations
            </Label>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input id="consultation-search" type="search" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Title, authority, reference…" className="h-9 bg-card pl-9" />
          </div>
          <div className="grid grid-cols-2 gap-2 md:flex">
            <Select value={status} onValueChange={(v) => set({ status: v === DEFAULT_STATUS ? undefined : v === "all" ? "any" : v })}>
              <SelectTrigger className="h-9 bg-card md:w-[160px]" aria-label="Filter by status">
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
            <Select value={projectId ?? "all"} onValueChange={(v) => set({ project_id: v === "all" ? undefined : v })}>
              <SelectTrigger className="h-9 bg-card md:w-[180px]" aria-label="Filter by project">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All projects</SelectItem>
                {projects.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={orderBy} onValueChange={(v) => set({ order_by: v === "published_at" ? undefined : v })}>
              <SelectTrigger className="col-span-2 h-9 bg-card md:w-[200px]" aria-label="Sort by">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ConsultationSortOptions.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    Sort: {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              aria-pressed={savedOnly}
              onClick={() => set({ saved: savedOnly ? undefined : "true" })}
              className={cn("col-span-2 h-9 font-normal md:col-span-1", savedOnly && "border-primary bg-primary-soft text-primary hover:bg-primary-soft hover:text-primary")}
            >
              <Bookmark /> Saved
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-caption font-medium text-muted-foreground">CPV</span>
          <CpvPicker value={cpv} onChange={(codes) => set({ cpv: codes.length ? codes.join(",") : undefined })} />
          {hasFilters && (
            <Button variant="link" size="sm" className="ml-auto h-7 px-1.5 text-xs" onClick={() => setSp(new URLSearchParams(), { replace: true })}>
              Reset filters
            </Button>
          )}
        </div>
      </div>

      <section aria-label="Results" className="space-y-4">
        <p className="text-[13px] text-muted-foreground" aria-live="polite">
          {isPending ? " " : `${formatNumber(data?.pagination.total ?? 0)} consultations`}
        </p>
        {isPending ? (
          <>
            <TableSkeleton rows={8} className="hidden md:flex" />
            <CardGridSkeleton count={3} className="md:hidden" />
          </>
        ) : isError ? (
          <div className="rounded-lg border border-border bg-card">
            <EmptyState icon={AlertTriangle} title="Could not load consultations" description={error?.message} action={<Button onClick={() => refetch()}>Try again</Button>} />
          </div>
        ) : !items.length ? (
          <div className="rounded-lg border border-border bg-card">
            <EmptyState icon={MessagesSquare} title="No consultations found" description={status === DEFAULT_STATUS ? "There are no open consultations matching these filters. Try including closed consultations." : "Try different filters."} />
          </div>
        ) : (
          <>
            <div className="hidden overflow-hidden rounded-lg border border-border bg-card md:block">
              <Table className="min-w-[960px]">
                <TableHeader className="bg-surface-soft">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="sticky left-0 z-10 w-[360px] bg-surface-soft">Consultation</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Published</TableHead>
                    <TableHead>Comment deadline</TableHead>
                    <TableHead className="text-right">Est. value</TableHead>
                    <TableHead>CPV</TableHead>
                    <TableHead>
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((c) => (
                    <TableRow key={c.id} className="group">
                      <TableCell className="sticky left-0 z-10 max-w-[360px] bg-card align-top group-hover:bg-muted/50">
                        <Link to={Routes.consultations.detail(c.id)} title={c.title} className="line-clamp-2 text-[13px] font-medium hover:text-primary hover:underline">
                          {c.title}
                        </Link>
                        {c.authority ? (
                          <Link to={Routes.authorities.detail(c.authority.id)} className="mt-0.5 block truncate text-caption text-muted-foreground hover:underline">
                            {c.authority.name}
                          </Link>
                        ) : (
                          <span className="mt-0.5 block truncate text-caption text-muted-foreground">{c.authority_name ?? "Authority not provided"}</span>
                        )}
                      </TableCell>
                      <TableCell className="align-top">
                        <StatusBadge status={c.status} label={statusLabel(c.status)} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap align-top text-[13px] tabular-nums">{formatDate(c.published_at) ?? <span className="text-muted-foreground">n/a</span>}</TableCell>
                      <TableCell className="whitespace-nowrap align-top">
                        <DeadlineIndicator deadline={c.comment_deadline} closed={c.status !== "OPEN"} compact />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right align-top text-[13px]">
                        <Money value={c.estimated_value} />
                      </TableCell>
                      <TableCell className="align-top">
                        <CpvTagList codes={c.cpv_codes} labels={labels} max={1} />
                      </TableCell>
                      <TableCell className="align-top">
                        <div className="flex items-center gap-1">
                          <SaveItemButton type="consultation" id={c.id} saved={c.is_saved} />
                          {c.official_url && (
                            <a href={officialHref(c.official_url)} target="_blank" rel="noopener noreferrer" className="inline-flex p-1.5 text-primary" aria-label={`Open ${c.title} on the official portal`}>
                              <ExternalLink className="size-4" />
                            </a>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="grid gap-3 md:hidden">
              {items.map((c) => (
                <ConsultationCard key={c.id} c={c} labels={labels} />
              ))}
            </div>
            {data && (
              <PaginationBar
                page={data.pagination.page}
                totalPages={data.pagination.total_pages}
                total={data.pagination.total}
                limit={data.pagination.limit}
                onPageChange={(p) => set({ page: p > 1 ? String(p) : undefined }, true)}
                onLimitChange={(l) => set({ limit: l === 25 ? undefined : String(l) })}
              />
            )}
          </>
        )}
      </section>
    </PageContainer>
  );
};

export default ConsultationsPage;
