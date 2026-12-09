import type { FC, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SectionHeadingProps {
  overline: string;
  title: ReactNode;
  description?: string;
  className?: string;
}

export const SectionHeading: FC<SectionHeadingProps> = ({ overline, title, description, className }) => (
  <div className={cn("grid gap-6 lg:grid-cols-[1fr_1fr] lg:items-end", className)}>
    <div>
      <p className="text-overline text-primary">{overline}</p>
      <h2 className="mt-4 font-display text-[38px] leading-[1.08] tracking-[-0.015em] text-foreground sm:text-[46px]">{title}</h2>
    </div>
    {description && <p className="text-[16px] leading-relaxed text-muted-foreground">{description}</p>}
  </div>
);
