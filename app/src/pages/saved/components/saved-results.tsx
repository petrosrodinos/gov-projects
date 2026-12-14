import type { FC, ReactNode } from "react";
import { AlertTriangle, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import { formatNumber } from "@/lib/format";
import type { Paginated } from "@/features/procurement/interfaces/procurement.interfaces";

interface SavedResultsProps {
  /** One-word plural for the count line and error title ("opportunities"). */
  noun: string;
  data: Paginated<unknown> | undefined;
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
  empty: { icon: LucideIcon; title: string; description: string; action?: ReactNode };
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
  /** Rendered only when there is at least one row. */
  children: ReactNode;
}

/** Loading / error / empty / pagination chrome shared by every list tab of the Saved page. */
export const SavedResults: FC<SavedResultsProps> = ({ noun, data, isPending, isError, errorMessage, onRetry, empty, onPageChange, onLimitChange, children }) => {
  if (isPending) return <TableSkeleton rows={6} />;
  if (isError)
    return (
      <div className="rounded-lg border border-border bg-card">
        <EmptyState icon={AlertTriangle} title={`Could not load saved ${noun}`} description={errorMessage} action={<Button onClick={onRetry}>Try again</Button>} />
      </div>
    );
  if (!data?.data.length)
    return (
      <div className="rounded-lg border border-border bg-card">
        <EmptyState icon={empty.icon} title={empty.title} description={empty.description} action={empty.action} />
      </div>
    );
  return (
    <section aria-label={`Saved ${noun}`} className="space-y-4">
      <p className="text-[13px] text-muted-foreground" aria-live="polite">
        {formatNumber(data.pagination.total)} saved {noun}
      </p>
      {children}
      <PaginationBar page={data.pagination.page} totalPages={data.pagination.total_pages} total={data.pagination.total} limit={data.pagination.limit} onPageChange={onPageChange} onLimitChange={onLimitChange} />
    </section>
  );
};
