import { useState, type ReactNode } from "react";
import { ChevronDown, HelpCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface ExplainWhyProps {
  summary?: string;
  children: ReactNode;
  defaultOpen?: boolean;
  className?: string;
}

/** Collapsible "Why?" block under every AI score/recommendation (DESIGN.MD explain-why). */
export function ExplainWhy({ summary, children, defaultOpen, className }: ExplainWhyProps) {
  const [open, setOpen] = useState(!!defaultOpen);
  return (
    <div className={cn("rounded-md border border-border bg-surface-soft", className)}>
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[13px] font-medium" aria-expanded={open}>
        <span className="inline-flex items-center gap-1.5">
          <HelpCircle className="size-3.5 text-muted-foreground" aria-hidden />
          Why?
          {summary && <span className="font-normal text-muted-foreground">— {summary}</span>}
        </span>
        <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && <div className="space-y-2 border-t border-border px-3 py-3 text-[13px]">{children}</div>}
    </div>
  );
}

/** Factor list for score breakdowns. */
export function FactorBreakdown({ factors }: { factors: { key: string; label: string; score: number; max?: number; detail?: string; assessment?: string }[] }) {
  return (
    <ul className="space-y-2">
      {factors.map((f) => {
        const max = f.max ?? 100;
        const pct = Math.round((f.score / max) * 100);
        return (
          <li key={f.key} className="space-y-1">
            <div className="flex items-center justify-between gap-3">
              <span className="font-medium">{f.label}</span>
              <span className="font-code text-muted-foreground">
                {f.score}/{max}
              </span>
            </div>
            <div className="h-1 overflow-hidden rounded-full bg-muted">
              <div className={cn("h-full rounded-full", pct >= 80 ? "bg-score-high" : pct >= 50 ? "bg-score-medium" : "bg-score-low")} style={{ width: `${Math.max(2, pct)}%` }} />
            </div>
            {(f.detail || f.assessment) && <p className="text-caption text-muted-foreground">{f.detail ?? f.assessment}</p>}
          </li>
        );
      })}
    </ul>
  );
}
