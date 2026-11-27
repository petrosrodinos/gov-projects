import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/** Removable applied-filter chip (DESIGN.MD filter-chip). */
export function FilterChip({ label, onRemove, className }: { label: string; onRemove?: () => void; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border border-hairline-strong bg-card px-2.5 py-1 text-xs font-medium text-body", className)}>
      {label}
      {onRemove && (
        <button type="button" onClick={onRemove} className="rounded-full text-muted-foreground hover:text-foreground" aria-label={`Remove filter ${label}`}>
          <X className="size-3" />
        </button>
      )}
    </span>
  );
}
