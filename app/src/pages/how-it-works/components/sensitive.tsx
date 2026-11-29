import type { FC, ReactNode } from "react";
import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { SensitiveMarkerLabel } from "@/config/constants/how-it-works/how-it-works-technical.content";
import { useCanViewSensitive } from "../hooks/use-can-view-sensitive";

/** Small "Sensitive · admins only" pill. */
export const SensitiveTag: FC<{ className?: string }> = ({ className }) => (
  <span className={cn("inline-flex w-fit shrink-0 items-center gap-1 rounded-full bg-warning-soft px-2 py-[3px] text-[11px] font-medium leading-none text-warning", className)}>
    <Lock className="size-3" aria-hidden />
    {SensitiveMarkerLabel}
  </span>
);

/** Renders children only for admins, inside a dashed warning frame with the sensitive tag. */
export const SensitiveBlock: FC<{ children: ReactNode; className?: string }> = ({ children, className }) => {
  const canView = useCanViewSensitive();
  if (!canView) return null;
  return (
    <div className={cn("space-y-3 rounded-lg border border-dashed border-warning/60 p-3 sm:p-4", className)}>
      <SensitiveTag />
      {children}
    </div>
  );
};

/** Inline code location, admins only. */
export const SensitivePath: FC<{ path: string; className?: string }> = ({ path, className }) => {
  const canView = useCanViewSensitive();
  if (!canView) return null;
  return (
    <span className={cn("inline-flex min-w-0 items-start gap-1 font-mono text-[11px] text-warning", className)} title={SensitiveMarkerLabel}>
      <Lock className="mt-[2px] size-3 shrink-0" aria-label={SensitiveMarkerLabel} />
      <code className="break-all">{path}</code>
    </span>
  );
};
