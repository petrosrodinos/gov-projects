import type { ReactNode } from "react";
import { Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface InfoTipProps {
  children: ReactNode;
  label?: string;
  className?: string;
}

/** Small (i) icon that explains a label, metric or column on hover/focus. */
export function InfoTip({ children, label = "More info", className }: InfoTipProps) {
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" aria-label={label} className={cn("inline-flex shrink-0 rounded-full text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", className)}>
            <Info className="size-3.5" aria-hidden />
          </button>
        </TooltipTrigger>
        <TooltipContent className="max-w-[280px] text-pretty font-normal leading-snug">{children}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
