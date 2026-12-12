import type { FC, ReactNode } from "react";
import { Link } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { DataUnavailable } from "@/components/ui/data-unavailable";
import { Routes } from "@/routes/routes";
import { cn } from "@/lib/utils";
import type { NamedRef } from "@/features/historical/interfaces/historical.interfaces";
import { officialHref } from "@/lib/official-link.utils";

/** Two-line clamped record title; full title in tooltip (DESIGN.MD long Greek titles). */
export const RecordTitle: FC<{ title: string; to?: string; reference?: string | null; className?: string }> = ({ title, to, reference, className }) => {
  const text = <span className="line-clamp-2 font-medium text-foreground">{title}</span>;
  return (
    <div className={cn("min-w-[220px] max-w-[420px]", className)}>
      <TooltipProvider delayDuration={400}>
        <Tooltip>
          <TooltipTrigger asChild>
            {to ? (
              <Link to={to} className="block hover:underline focus-visible:underline focus-visible:outline-none">
                {text}
              </Link>
            ) : (
              <span className="block">{text}</span>
            )}
          </TooltipTrigger>
          <TooltipContent className="max-w-md">{title}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
      {reference && <span className="font-code mt-0.5 block text-[11px] text-muted-foreground">{reference}</span>}
    </div>
  );
};

export const AuthorityLink: FC<{ authority: NamedRef | null | undefined; className?: string }> = ({ authority, className }) =>
  authority ? (
    <Link to={Routes.authorities.detail(authority.id)} className={cn("line-clamp-2 min-w-[160px] max-w-[260px] text-primary hover:underline", className)} title={authority.name}>
      {authority.name}
    </Link>
  ) : (
    <DataUnavailable className={className} />
  );

export const SupplierLinks: FC<{ suppliers: NamedRef[] | null | undefined; max?: number; emptyReason?: string }> = ({ suppliers, max = 2, emptyReason }) => {
  if (!suppliers?.length) return <DataUnavailable reason={emptyReason ?? "The official record does not list a winning supplier."} />;
  return (
    <div className="flex min-w-[160px] max-w-[260px] flex-col gap-0.5">
      {suppliers.slice(0, max).map((s) => (
        <Link key={s.id} to={Routes.suppliers.detail(s.id)} className="line-clamp-1 text-primary hover:underline" title={s.name}>
          {s.name}
        </Link>
      ))}
      {suppliers.length > max && <span className="text-caption text-muted-foreground">+{suppliers.length - max} more</span>}
    </div>
  );
};

export const OfficialLink: FC<{ url: string | null | undefined; label?: ReactNode; iconOnly?: boolean }> = ({ url, label = "Official record", iconOnly }) => {
  if (!url) return <span className="text-caption italic text-muted-foreground">No link</span>;
  return (
    <a href={officialHref(url)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 whitespace-nowrap text-[13px] text-primary hover:underline" aria-label={iconOnly ? "Open official record (new tab)" : undefined}>
      {!iconOnly && label}
      <ExternalLink className="size-3.5" aria-hidden />
    </a>
  );
};
