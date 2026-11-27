import type { FC } from "react";
import { cn } from "@/lib/utils";
import type { FilterGroup } from "@/features/procurement/interfaces/procurement.interfaces";
import { summarizeFilter } from "../utils/filter-summary";

interface CriteriaSummaryProps {
  definition: FilterGroup;
  cpvLabels?: Record<string, string>;
  emptyText?: string;
  className?: string;
}

/** Filter tree rendered as readable chips with AND/OR joiners. */
export const CriteriaSummary: FC<CriteriaSummaryProps> = ({ definition, cpvLabels, emptyText = "No criteria — every opportunity is considered.", className }) => {
  const chips = summarizeFilter(definition, cpvLabels);
  if (!chips.length) return <p className={cn("text-[13px] italic text-muted-foreground", className)}>{emptyText}</p>;
  return (
    <ul className={cn("flex flex-wrap items-center gap-1.5", className)} aria-label="Criteria">
      {chips.map((chip, i) => (
        <li key={i} className="inline-flex max-w-full items-center gap-1.5">
          {i > 0 && <span className="text-[11px] font-semibold uppercase text-muted-foreground">{chips[i - 1].depth !== chip.depth ? "·" : chip.op}</span>}
          <span className={cn("max-w-full truncate rounded-full border border-hairline-strong bg-card px-2.5 py-1 text-xs font-medium text-body", chip.depth > 0 && "border-dashed")} title={chip.text}>
            {chip.text}
          </span>
        </li>
      ))}
    </ul>
  );
};
