import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SectionCardProps {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  /** Renders children edge-to-edge (tables). */
  flush?: boolean;
  id?: string;
}

/** Bordered surface card per DESIGN.MD `card` (hairline border, no shadow, 10px radius). */
export function SectionCard({ title, description, actions, children, className, contentClassName, flush, id }: SectionCardProps) {
  return (
    <section id={id} className={cn("min-w-0 rounded-lg border border-border bg-card", className)} aria-label={typeof title === "string" ? title : undefined}>
      {(title || actions) && (
        <header className={cn("flex flex-wrap items-start justify-between gap-2 px-4 pt-4 sm:px-5", flush && "pb-3")}>
          <div className="min-w-0 space-y-0.5">
            {title && <h2 className="text-card-title text-foreground">{title}</h2>}
            {description && <p className="text-caption text-muted-foreground">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cn(flush ? "border-t border-border" : "p-4 sm:p-5", !flush && title && "pt-3 sm:pt-3", contentClassName)}>{children}</div>
    </section>
  );
}

/** Label/value rows (definition list) for official data blocks. */
export function FieldList({ children, className, columns = 1 }: { children: ReactNode; className?: string; columns?: 1 | 2 }) {
  return <dl className={cn("grid gap-x-6 gap-y-3", columns === 2 && "sm:grid-cols-2", className)}>{children}</dl>;
}

export function Field({ label, children, className, full }: { label: ReactNode; children: ReactNode; className?: string; full?: boolean }) {
  return (
    <div className={cn("min-w-0 space-y-0.5", full && "sm:col-span-2", className)}>
      <dt className="text-caption text-muted-foreground">{label}</dt>
      <dd className="break-words text-[13px] text-foreground">{children}</dd>
    </div>
  );
}
