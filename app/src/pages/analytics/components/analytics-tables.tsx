import type { FC, ReactNode } from "react";
import { Link } from "react-router-dom";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Money, DataUnavailable } from "@/components/ui/data-unavailable";
import { CpvTag, CpvTagList } from "@/components/ui/cpv-tag";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Routes } from "@/routes/routes";
import { SearchX } from "lucide-react";

import type { AnalyticsAuthorityRow, AnalyticsCpvRow, AnalyticsSupplierRow } from "@/features/analytics/interfaces/analytics.interfaces";

export const SectionCard: FC<{ title: string; description?: string; children: ReactNode; actions?: ReactNode; className?: string }> = ({ title, description, children, actions, className }) => (
  <section className={cn("min-w-0 rounded-lg border border-border bg-card p-5", className)} aria-label={title}>
    <header className="mb-4 flex flex-wrap items-start justify-between gap-2">
      <div>
        <h2 className="text-card-title">{title}</h2>
        {description && <p className="text-caption text-muted-foreground">{description}</p>}
      </div>
      {actions}
    </header>
    {children}
  </section>
);

const Head: FC<{ children: ReactNode; right?: boolean }> = ({ children, right }) => <TableHead className={cn("whitespace-nowrap bg-surface-soft", right && "text-right")}>{children}</TableHead>;

export const TableState: FC<{ loading: boolean; empty: boolean; error?: string; children: ReactNode }> = ({ loading, empty, error, children }) => {
  if (loading)
    return (
      <div className="space-y-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </div>
    );
  if (error) return <EmptyState icon={SearchX} title="Could not load data" description={error} />;
  if (empty) return <EmptyState icon={SearchX} title="No data for this scope" description="Try a longer period or remove filters." />;
  return <div className="overflow-x-auto">{children}</div>;
};

export const CpvStatsTable: FC<{ rows: AnalyticsCpvRow[] }> = ({ rows }) => (
  <Table className="text-[13px]">
    <TableHeader>
      <TableRow>
        <Head>Category</Head>
        <Head right>Competitions</Head>
        <Head right>Total value</Head>
        <Head right>Average</Head>
        <Head right>Median</Head>
      </TableRow>
    </TableHeader>
    <TableBody>
      {rows.map((r) => (
        <TableRow key={r.cpv_prefix}>
          <TableCell>
            <div className="flex min-w-[200px] items-start gap-2">
              <CpvTag code={r.cpv_code ?? r.cpv_prefix} />
              <span className="line-clamp-2">{r.label}</span>
            </div>
          </TableCell>
          <TableCell className="text-right tabular-nums">{formatNumber(r.competitions)}</TableCell>
          <TableCell className="text-right">
            <Money value={r.total_value} className="whitespace-nowrap" />
          </TableCell>
          <TableCell className="text-right">
            <Money value={r.average_value} className="whitespace-nowrap" />
          </TableCell>
          <TableCell className="text-right">
            <Money value={r.median_value} className="whitespace-nowrap" />
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
);

export const AuthorityStatsTable: FC<{ rows: AnalyticsAuthorityRow[] }> = ({ rows }) => (
  <Table className="text-[13px]">
    <TableHeader>
      <TableRow>
        <Head>Authority</Head>
        <Head right>Procurements</Head>
        <Head right>Total spending</Head>
        <Head right>Average</Head>
        <Head>Most common category</Head>
      </TableRow>
    </TableHeader>
    <TableBody>
      {rows.map((r) => (
        <TableRow key={r.authority.id}>
          <TableCell>
            <Link to={Routes.authorities.detail(r.authority.id)} className="line-clamp-2 min-w-[180px] text-primary hover:underline">
              {r.authority.name}
            </Link>
            {r.authority.authority_type && <span className="text-caption text-muted-foreground">{r.authority.authority_type}</span>}
          </TableCell>
          <TableCell className="text-right tabular-nums">{formatNumber(r.procurements)}</TableCell>
          <TableCell className="text-right">
            <Money value={r.total_spending} className="whitespace-nowrap" />
          </TableCell>
          <TableCell className="text-right">
            <Money value={r.average_procurement} className="whitespace-nowrap" />
          </TableCell>
          <TableCell>{r.most_common_category ? <span className="line-clamp-2 min-w-[160px]">{r.most_common_category}</span> : <DataUnavailable />}</TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
);

export const SupplierStatsTable: FC<{ rows: AnalyticsSupplierRow[]; cpvLabels?: Record<string, string> }> = ({ rows, cpvLabels }) => (
  <Table className="text-[13px]">
    <TableHeader>
      <TableRow>
        <Head>Supplier</Head>
        <Head right>Contracts won</Head>
        <Head right>Total value</Head>
        <Head right>Average</Head>
        <Head>Categories</Head>
        <Head right>Authorities</Head>
      </TableRow>
    </TableHeader>
    <TableBody>
      {rows.map((r) => (
        <TableRow key={r.supplier.id}>
          <TableCell>
            <Link to={Routes.suppliers.detail(r.supplier.id)} className="line-clamp-2 min-w-[180px] text-primary hover:underline">
              {r.supplier.name}
            </Link>
          </TableCell>
          <TableCell className="text-right tabular-nums">{formatNumber(r.contracts_won)}</TableCell>
          <TableCell className="text-right">
            <Money value={r.total_contract_value} className="whitespace-nowrap" />
          </TableCell>
          <TableCell className="text-right">
            <Money value={r.average_contract} className="whitespace-nowrap" />
          </TableCell>
          <TableCell>
            <CpvTagList codes={r.categories} max={3} labels={cpvLabels} />
          </TableCell>
          <TableCell className="text-right tabular-nums">{formatNumber(r.authorities_count)}</TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
);
