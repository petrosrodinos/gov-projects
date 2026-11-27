import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { usePageMetadata } from "@/hooks/use-page-metadata";
import { environments } from "@/config/environments";

interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  overline?: ReactNode;
  documentTitle?: string;
  className?: string;
}

/** Page H1 + description + actions; sets the document title. */
export function PageHeader({ title, description, actions, overline, documentTitle, className }: PageHeaderProps) {
  usePageMetadata({ title: `${documentTitle ?? (typeof title === "string" ? title : "")} · ${environments.APP_NAME}` });
  return (
    <div className={cn("flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between", className)}>
      <div className="min-w-0 space-y-1">
        {overline && <div className="text-overline text-muted-foreground">{overline}</div>}
        <h1 className="text-page-title break-words text-foreground">{title}</h1>
        {description && <div className="text-[14px] text-muted-foreground">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 sm:shrink-0">{actions}</div>}
    </div>
  );
}

/** Standard page container: max 1440px, 24px padding/gap (DESIGN.MD layout). */
export function PageContainer({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 md:px-6", className)}>{children}</div>;
}
