import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface DashboardSectionProps {
  title: string;
  description?: string;
  to?: string;
  linkLabel?: string;
  loading?: boolean;
  children: ReactNode;
  className?: string;
}

export function DashboardSection({ title, description, to, linkLabel = "View all", loading, children, className }: DashboardSectionProps) {
  return (
    <section className={cn("flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-card", className)} aria-label={title}>
      <header className="flex items-start justify-between gap-2 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <h2 className="text-card-title">{title}</h2>
          {description && <p className="text-caption text-muted-foreground">{description}</p>}
        </div>
        {to && (
          <Link to={to} className="inline-flex shrink-0 items-center gap-1 text-[13px] font-medium text-primary hover:underline">
            {linkLabel} <ArrowRight className="size-3.5" />
          </Link>
        )}
      </header>
      <div className="min-h-0 flex-1">
        {loading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : (
          children
        )}
      </div>
    </section>
  );
}

export function SectionEmpty({ children }: { children: ReactNode }) {
  return <p className="px-4 py-8 text-center text-[13px] text-muted-foreground">{children}</p>;
}
