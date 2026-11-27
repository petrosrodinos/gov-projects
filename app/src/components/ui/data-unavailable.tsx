import { Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { formatMoney } from "@/lib/format";

/** Literal "Data unavailable" — never a dash that could be read as zero, never a guess. */
export function DataUnavailable({ className, reason }: { className?: string; reason?: string }) {
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className={cn("inline-flex items-center gap-1 text-[13px] italic text-muted-foreground", className)}>
            Data unavailable
            <Info className="size-3" aria-hidden />
          </span>
        </TooltipTrigger>
        <TooltipContent>{reason ?? "The official source did not provide this value."}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/** Money with tabular numerals, or "Data unavailable". */
export function Money({ value, compact, className, caption }: { value: number | null | undefined; compact?: boolean; className?: string; caption?: string }) {
  const formatted = formatMoney(value, compact);
  if (!formatted) return <DataUnavailable className={className} />;
  return (
    <span className={cn("tabular-nums", className)}>
      {formatted}
      {caption && <span className="ml-1 text-caption text-muted-foreground">{caption}</span>}
    </span>
  );
}
