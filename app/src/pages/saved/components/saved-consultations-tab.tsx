import { useMemo, type FC } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, MessagesSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CpvTagList } from "@/components/ui/cpv-tag";
import { DeadlineIndicator } from "@/components/ui/deadline-indicator";
import { Money } from "@/components/ui/data-unavailable";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Routes } from "@/routes/routes";
import { formatDate } from "@/lib/format";
import { officialHref } from "@/lib/official-link.utils";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { ConsultationStatusFormOptions } from "@/config/constants/dropdowns/procurement/procurement-status-form.options";
import { SaveItemButton } from "@/features/saved-items/components/save-item-button";
import { useGetConsultations } from "@/features/consultations/hooks/use-consultations";
import { useCpvLabels } from "@/features/reference/hooks/use-reference";
import type { ConsultationListItem } from "@/features/consultations/interfaces/consultations.interfaces";
import { useSavedPaging } from "../hooks";
import { SavedResults } from "./saved-results";

const statusLabel = (s: string) => getDropdownOptionLabel(ConsultationStatusFormOptions, s);
const authorityName = (c: ConsultationListItem) => c.authority?.name ?? c.authority_name ?? "Authority not provided";

export const SavedConsultationsTab: FC = () => {
  const { page, limit, setPage, setLimit } = useSavedPaging();
  // `status` is omitted on purpose: saved consultations stay listed after they close.
  const query = useMemo(() => ({ saved: true, page, limit }), [page, limit]);
  const { data, isPending, isError, error, refetch } = useGetConsultations(query);
  const items = useMemo(() => data?.data ?? [], [data]);
  const { data: labels } = useCpvLabels(useMemo(() => Array.from(new Set(items.flatMap((c) => c.cpv_codes.slice(0, 2)))), [items]));

  return (
    <SavedResults
      noun="consultations"
      data={data}
      isPending={isPending}
      isError={isError}
      errorMessage={error?.message}
      onRetry={() => refetch()}
      empty={{
        icon: MessagesSquare,
        title: "No saved consultations yet",
        description: "Use “Save” on a consultation to keep track of it before the comment deadline.",
        action: (
          <Button asChild>
            <Link to={Routes.consultations.root}>Browse consultations</Link>
          </Button>
        ),
      }}
      onPageChange={setPage}
      onLimitChange={setLimit}
    >
      <div className="hidden overflow-hidden rounded-lg border border-border bg-card md:block">
        <Table className="min-w-[960px]">
          <TableHeader className="bg-surface-soft">
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-[360px]">Consultation</TableHead>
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
              <TableRow key={c.id}>
                <TableCell className="max-w-[360px] align-top">
                  <Link to={Routes.consultations.detail(c.id)} title={c.title} className="line-clamp-2 text-[13px] font-medium hover:text-primary hover:underline">
                    {c.title}
                  </Link>
                  <span className="mt-0.5 block truncate text-caption text-muted-foreground">{authorityName(c)}</span>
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
          <article key={c.id} className="space-y-2 rounded-lg border border-border bg-card p-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={c.status} label={statusLabel(c.status)} />
              <DeadlineIndicator deadline={c.comment_deadline} closed={c.status !== "OPEN"} compact />
            </div>
            <Link to={Routes.consultations.detail(c.id)} className="text-card-title line-clamp-2 text-foreground hover:text-primary hover:underline">
              {c.title}
            </Link>
            <p className="truncate text-[13px] text-muted-foreground">{authorityName(c)}</p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Money value={c.estimated_value} className="text-sm font-semibold" />
              <CpvTagList codes={c.cpv_codes} labels={labels} />
            </div>
            <SaveItemButton type="consultation" id={c.id} saved={c.is_saved} className="-ml-2" />
          </article>
        ))}
      </div>
    </SavedResults>
  );
};
