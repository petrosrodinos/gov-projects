import { useMemo, useState, type FC, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowUp, ArrowUpDown, Building2, Factory, Search, SearchX } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { MultiSelect } from "@/components/ui/multi-select";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Money } from "@/components/ui/data-unavailable";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { formatDate, formatNumber } from "@/lib/format";
import { Routes } from "@/routes/routes";
import { RegionFilterOptions, getRegionLabel } from "@/config/constants/dropdowns/shared/region.options";
import { useAuthorities, useAuthorityTypes, useCpvChildren, useSupplierStats, useSuppliers } from "@/features/reference/hooks/use-reference";

type Kind = "authorities" | "suppliers";
type Dir = "asc" | "desc";
type AuthorityField = "name" | "type" | "city" | "region";
type SupplierField = "name" | "contracts" | "awards" | "total" | "average" | "last_signed";

const ALL = "all";
const ACTIVITY_OPTIONS = [
  { id: ALL, label: "All activity" },
  { id: "contracts", label: "Has contracts" },
  { id: "awards_only", label: "Awards only" },
];
const AUTHORITY_FIELDS: AuthorityField[] = ["name", "type", "city", "region"];
const SUPPLIER_FIELDS: SupplierField[] = ["name", "contracts", "awards", "total", "average", "last_signed"];
/** Numeric/date columns read best largest-first on first click. */
const DESC_FIRST = new Set<string>(["contracts", "awards", "total", "average", "last_signed"]);

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

type SortValue = string | number | null | undefined;
const compare = (a: SortValue, b: SortValue, dir: Dir) => {
  const aEmpty = a === null || a === undefined || a === "";
  const bEmpty = b === null || b === undefined || b === "";
  if (aEmpty || bEmpty) return aEmpty === bEmpty ? 0 : aEmpty ? 1 : -1; // empty values always last
  const r = typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b), "el", { sensitivity: "base", numeric: true });
  return dir === "asc" ? r : -r;
};

const SortHead: FC<{ field: string; sort: string; dir: Dir; onSort: (f: string) => void; children: ReactNode; className?: string; align?: "right" }> = ({ field, sort, dir, onSort, children, className, align }) => {
  const active = sort === field;
  const Icon = !active ? ArrowUpDown : dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <TableHead className={cn(align === "right" && "text-right", className)} aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" onClick={() => onSort(field)} className={cn("inline-flex items-center gap-1 rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring", active && "text-foreground")}>
        {children}
        <Icon className={cn("size-3.5", !active && "opacity-50")} aria-hidden />
      </button>
    </TableHead>
  );
};

const NotAvailable = () => <span className="text-muted-foreground">n/a</span>;

const DirectoryPage: FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const kind: Kind = searchParams.get("tab") === "suppliers" ? "suppliers" : "authorities";
  const q = searchParams.get("q") ?? "";
  const type = searchParams.get("type") ?? ALL;
  const region = searchParams.get("region") ?? ALL;
  const activity = searchParams.get("activity") ?? ALL;
  const categories = useMemo(() => (searchParams.get("cpv") ?? "").split(",").filter(Boolean), [searchParams]);
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const limit = [25, 50, 100].includes(Number(searchParams.get("limit"))) ? Number(searchParams.get("limit")) : 25;
  const fields: string[] = kind === "authorities" ? AUTHORITY_FIELDS : SUPPLIER_FIELDS;
  const sortParam = searchParams.get("sort") ?? "";
  const sort = fields.includes(sortParam) ? sortParam : "name";
  const dir: Dir = searchParams.get("dir") === "desc" ? "desc" : searchParams.get("dir") === "asc" ? "asc" : DESC_FIRST.has(sort) ? "desc" : "asc";
  const [draft, setDraft] = useState(q);

  const authorities = useAuthorities(kind === "authorities");
  const suppliers = useSuppliers(kind === "suppliers");
  const stats = useSupplierStats(kind === "suppliers");
  const { data: types } = useAuthorityTypes();
  const { data: divisions } = useCpvChildren(null, kind === "suppliers");
  const categoryOptions = useMemo(() => (divisions ?? []).map((d) => ({ id: d.digits.slice(0, 2), label: `${d.digits.slice(0, 2)} · ${d.description_en ?? d.description_el}` })), [divisions]);
  const active = kind === "authorities" ? authorities : suppliers;

  const setParams = (patch: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([k, v]) => (v === null || v === "" ? next.delete(k) : next.set(k, v)));
    if (resetPage) next.delete("page");
    setSearchParams(next, { replace: true });
  };

  const onSort = (field: string) => setParams({ sort: field, dir: field === sort ? (dir === "asc" ? "desc" : "asc") : DESC_FIRST.has(field) ? "desc" : "asc" });

  const statsById = useMemo(() => new Map((stats.data ?? []).map((s) => [s.id, s])), [stats.data]);

  const authorityRows = useMemo(() => {
    const needle = norm(q.trim());
    const rows = (authorities.data ?? []).filter((a) => (type === ALL || a.authority_type === type) && (!needle || norm(a.name).includes(needle) || (a.city ? norm(a.city).includes(needle) : false)));
    const value = (a: (typeof rows)[number]): SortValue => (sort === "type" ? a.authority_type : sort === "city" ? a.city : sort === "region" ? (a.region_code ? getRegionLabel(a.region_code.slice(0, 4)) : null) : a.name);
    return [...rows].sort((a, b) => compare(value(a), value(b), dir) || a.name.localeCompare(b.name, "el"));
  }, [q, type, sort, dir, authorities.data]);

  const supplierRows = useMemo(() => {
    const needle = norm(q.trim());
    const rows = (suppliers.data ?? [])
      .filter((s) => !needle || norm(s.name).includes(needle))
      .filter((s) => region === ALL || s.nuts_code?.slice(0, 4) === region)
      .map((s) => ({ ...s, stats: statsById.get(s.id) }))
      .filter((s) => (activity === "contracts" ? !!s.stats?.contracts : activity === "awards_only" ? !s.stats?.contracts && !!s.stats?.awards : true))
      .filter((s) => !categories.length || categories.some((c) => s.stats?.cpv_divisions.includes(c)));
    const value = (s: (typeof rows)[number]): SortValue => {
      switch (sort) {
        case "contracts":
          return s.stats?.contracts ?? 0;
        case "awards":
          return s.stats?.awards ?? 0;
        case "total":
          return s.stats?.total_value ?? 0;
        case "average":
          return s.stats?.average_contract;
        case "last_signed":
          return s.stats?.last_signed ? new Date(s.stats.last_signed).getTime() : null;
        default:
          return s.name;
      }
    };
    return [...rows].sort((a, b) => compare(value(a), value(b), dir) || a.name.localeCompare(b.name, "el"));
  }, [q, region, activity, categories, sort, dir, suppliers.data, statsById]);

  const total = kind === "authorities" ? authorityRows.length : supplierRows.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const current = Math.min(page, totalPages);
  const from = (current - 1) * limit;

  return (
    <PageContainer>
      <PageHeader title="Authorities & Suppliers" description="Browse contracting authorities and suppliers appearing in public procurement data. Open any entry for its full profile." />

      <Tabs
        value={kind}
        onValueChange={(v) => {
          setDraft("");
          setSearchParams(v === "suppliers" ? { tab: "suppliers" } : {}, { replace: true });
        }}
      >
        <TabsList>
          <TabsTrigger value="authorities">
            <Building2 /> Authorities
          </TabsTrigger>
          <TabsTrigger value="suppliers">
            <Factory /> Suppliers
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => e.preventDefault()}>
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setParams({ q: e.target.value.trim() });
            }}
            placeholder={kind === "authorities" ? "Search authorities or cities…" : "Search suppliers…"}
            className="h-8 bg-card pl-8"
            aria-label="Search"
          />
        </div>
        {kind === "authorities" && (
          <Select value={type} onValueChange={(v) => setParams({ type: v === ALL ? null : v })}>
            <SelectTrigger className="h-8 w-[220px] bg-card" aria-label="Authority type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All types</SelectItem>
              {(types ?? []).map((t) => (
                <SelectItem key={t.value} value={t.value}>
                  {t.value} ({formatNumber(t.count)})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {kind === "suppliers" && (
          <>
            <MultiSelect options={categoryOptions} value={categories} onChange={(v) => setParams({ cpv: v.join(",") })} placeholder="All categories" clearLabel="All categories" className="h-8 w-[220px] bg-card" aria-label="Category (CPV division)" />
            <Select value={region} onValueChange={(v) => setParams({ region: v === ALL ? null : v })}>
              <SelectTrigger className="h-8 w-[180px] bg-card" aria-label="Region">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RegionFilterOptions.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={activity} onValueChange={(v) => setParams({ activity: v === ALL ? null : v })}>
              <SelectTrigger className="h-8 w-[160px] bg-card" aria-label="Activity">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ACTIVITY_OPTIONS.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {(categories.length > 0 || region !== ALL || activity !== ALL) && (
              <Button type="button" variant="ghost" size="sm" className="h-8" onClick={() => setParams({ cpv: null, region: null, activity: null })}>
                Clear filters
              </Button>
            )}
          </>
        )}
        {!active.isPending && <span className="ml-auto text-[13px] tabular-nums text-muted-foreground">{formatNumber(total)} results</span>}
      </form>

      {active.isError ? (
        <EmptyState icon={SearchX} title="Could not load the directory" description={active.error.message} action={<Button onClick={() => active.refetch()}>Try again</Button>} />
      ) : active.isPending ? (
        <TableSkeleton rows={10} />
      ) : total === 0 ? (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState icon={SearchX} title="No matches" description="Try a different name or clear the filters." />
        </div>
      ) : kind === "authorities" ? (
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <Table>
            <TableHeader className="bg-surface-soft">
              <TableRow className="hover:bg-transparent">
                <SortHead field="name" sort={sort} dir={dir} onSort={onSort}>
                  Name
                </SortHead>
                <SortHead field="type" sort={sort} dir={dir} onSort={onSort}>
                  Type
                </SortHead>
                <SortHead field="city" sort={sort} dir={dir} onSort={onSort}>
                  City
                </SortHead>
                <SortHead field="region" sort={sort} dir={dir} onSort={onSort}>
                  Region
                </SortHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {authorityRows.slice(from, from + limit).map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="max-w-[420px] text-[13px] font-medium">
                    <Link to={Routes.authorities.detail(a.id)} className="line-clamp-2 hover:text-primary hover:underline">
                      {a.name}
                    </Link>
                  </TableCell>
                  <TableCell className="text-[13px]">{a.authority_type ?? <NotAvailable />}</TableCell>
                  <TableCell className="text-[13px]">{a.city ?? <NotAvailable />}</TableCell>
                  <TableCell className="text-[13px]">{(a.region_code && getRegionLabel(a.region_code.slice(0, 4))) || <NotAvailable />}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className={cn("overflow-x-auto rounded-lg border border-border bg-card transition-opacity", stats.isPending && "opacity-70")} aria-busy={stats.isPending}>
          <Table className="min-w-[860px]">
            <TableHeader className="bg-surface-soft">
              <TableRow className="hover:bg-transparent">
                <SortHead field="name" sort={sort} dir={dir} onSort={onSort}>
                  Name
                </SortHead>
                <SortHead field="contracts" sort={sort} dir={dir} onSort={onSort} align="right">
                  Public contracts
                </SortHead>
                <SortHead field="awards" sort={sort} dir={dir} onSort={onSort} align="right">
                  Awards
                </SortHead>
                <SortHead field="total" sort={sort} dir={dir} onSort={onSort} align="right">
                  Total contract value
                </SortHead>
                <SortHead field="average" sort={sort} dir={dir} onSort={onSort} align="right">
                  Average contract
                </SortHead>
                <SortHead field="last_signed" sort={sort} dir={dir} onSort={onSort}>
                  Last signed
                </SortHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {supplierRows.slice(from, from + limit).map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="max-w-[360px] text-[13px] font-medium">
                    <Link to={Routes.suppliers.detail(s.id)} className="line-clamp-2 hover:text-primary hover:underline">
                      {s.name}
                    </Link>
                  </TableCell>
                  <TableCell className="text-right text-[13px] tabular-nums">{formatNumber(s.stats?.contracts ?? 0)}</TableCell>
                  <TableCell className="text-right text-[13px] tabular-nums">{formatNumber(s.stats?.awards ?? 0)}</TableCell>
                  <TableCell className="whitespace-nowrap text-right text-[13px]">
                    <Money value={s.stats?.contracts ? s.stats.total_value : null} compact />
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right text-[13px]">
                    <Money value={s.stats?.average_contract} compact />
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-[13px] tabular-nums">{formatDate(s.stats?.last_signed) ?? <NotAvailable />}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {total > 0 && (
        <PaginationBar page={current} totalPages={totalPages} total={total} limit={limit} onPageChange={(p) => setParams({ page: String(p) }, false)} onLimitChange={(l) => setParams({ limit: String(l) })} />
      )}
    </PageContainer>
  );
};

export default DirectoryPage;
