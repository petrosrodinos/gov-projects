import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface CpvTagProps {
  code: string;
  description?: string | null;
  className?: string;
}

/** Mono CPV code chip; tooltip shows the description when known. */
export function CpvTag({ code, description, className }: CpvTagProps) {
  const tag = <span className={cn("font-code inline-flex items-center rounded-xs bg-surface-soft px-1.5 py-0.5 text-body", className)}>{code}</span>;
  if (!description) return tag;
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>{tag}</TooltipTrigger>
        <TooltipContent className="max-w-xs">{description}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/** First N CPV tags + "+N". */
export function CpvTagList({ codes, max = 2, labels }: { codes: string[]; max?: number; labels?: Record<string, string> }) {
  if (!codes?.length) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {codes.slice(0, max).map((c) => (
        <CpvTag key={c} code={c} description={labels?.[c]} />
      ))}
      {codes.length > max && <span className="text-caption text-muted-foreground">+{codes.length - max}</span>}
    </span>
  );
}
