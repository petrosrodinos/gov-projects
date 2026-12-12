import type { FC } from "react";
import { Link } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Money } from "@/components/ui/data-unavailable";
import { Routes } from "@/routes/routes";
import { formatDate } from "@/lib/format";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { ComparableTypeOptions } from "@/config/constants/dropdowns/procurement/opportunity-detail.options";
import type { ComparableType } from "@/features/opportunities/interfaces/opportunities.interfaces";
import { officialHref } from "@/lib/official-link.utils";

export interface ComparableRow {
  id: string;
  type: ComparableType;
  reference_number: string;
  title: string;
  value: number;
  budget: number | null;
  date: string | null;
  authority: string | null;
  suppliers: { id?: string; name: string }[];
  similarity: number;
  reasons: string[];
  official_url: string | null;
}

/** Comparable historical contracts/awards with similarity + selection reasons (explainability). */
export const ComparablesTable: FC<{ rows: ComparableRow[] }> = ({ rows }) => (
  <Table className="min-w-[900px]">
    <TableHeader className="bg-surface-soft">
      <TableRow className="hover:bg-transparent">
        <TableHead className="sticky left-0 z-10 w-[320px] bg-surface-soft">Record</TableHead>
        <TableHead>Winner</TableHead>
        <TableHead>Date</TableHead>
        <TableHead className="text-right">Value</TableHead>
        <TableHead className="text-right">Budget</TableHead>
        <TableHead className="text-right">Similarity</TableHead>
        <TableHead>Why comparable</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {rows.map((r) => (
        <TableRow key={`${r.type}-${r.id}`} className="group">
          <TableCell className="sticky left-0 z-10 max-w-[320px] bg-card align-top group-hover:bg-muted/50">
            <Link to={r.type === "contract" ? Routes.competitions.contract(r.id) : Routes.competitions.award(r.id)} className="line-clamp-2 text-[13px] font-medium text-foreground hover:text-primary hover:underline" title={r.title}>
              {r.title}
            </Link>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-caption text-muted-foreground">
              <span>{getDropdownOptionLabel(ComparableTypeOptions, r.type)}</span>
              <span className="font-code">{r.reference_number}</span>
              {r.official_url && (
                <a href={officialHref(r.official_url)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center text-primary hover:underline" aria-label="Official record">
                  <ExternalLink className="size-3" />
                </a>
              )}
            </div>
            {r.authority && <div className="truncate text-caption text-muted-foreground">{r.authority}</div>}
          </TableCell>
          <TableCell className="max-w-[200px] align-top text-[13px]">
            {r.suppliers.length ? (
              r.suppliers.map((s, i) =>
                s.id ? (
                  <Link key={s.id} to={Routes.suppliers.detail(s.id)} className="block truncate text-primary hover:underline">
                    {s.name}
                  </Link>
                ) : (
                  <span key={i} className="block truncate">
                    {s.name}
                  </span>
                ),
              )
            ) : (
              <span className="text-muted-foreground">Not published</span>
            )}
          </TableCell>
          <TableCell className="whitespace-nowrap align-top text-[13px] tabular-nums">{formatDate(r.date) ?? <span className="text-muted-foreground">n/a</span>}</TableCell>
          <TableCell className="whitespace-nowrap text-right align-top text-[13px]">
            <Money value={r.value} />
          </TableCell>
          <TableCell className="whitespace-nowrap text-right align-top text-[13px]">
            <Money value={r.budget} />
          </TableCell>
          <TableCell className="text-right align-top font-code">{Math.round(r.similarity * 100)}%</TableCell>
          <TableCell className="align-top">
            <div className="flex max-w-[260px] flex-wrap gap-1">
              {r.reasons.map((reason) => (
                <span key={reason} className="rounded-xs bg-surface-soft px-1.5 py-0.5 text-[11px] text-body">
                  {reason}
                </span>
              ))}
            </div>
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
);
