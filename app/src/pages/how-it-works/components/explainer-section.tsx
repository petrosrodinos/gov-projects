import type { FC, ReactNode } from "react";
import { SensitivePath } from "./sensitive";

interface ExplainerSectionProps {
  overline: string;
  title: string;
  description?: string;
  /** Code location, shown to admins only. */
  path?: string;
  children: ReactNode;
}

/** Overline + section title + optional intro, followed by the section body. */
export const ExplainerSection: FC<ExplainerSectionProps> = ({ overline, title, description, path, children }) => (
  <section className="space-y-4">
    <div className="max-w-3xl space-y-1">
      <div className="text-overline text-muted-foreground">{overline}</div>
      <h2 className="text-section-title text-foreground">{title}</h2>
      {description && <p className="text-[14px] text-muted-foreground">{description}</p>}
      {path && <SensitivePath path={path} />}
    </div>
    {children}
  </section>
);
