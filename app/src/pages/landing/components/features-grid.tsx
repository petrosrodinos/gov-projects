import type { FC } from "react";
import { LandingFeatures } from "@/config/constants/landing/landing.content";
import { cn } from "@/lib/utils";
import { SectionHeading } from "./section-heading";

/** Feature grid. AI features carry the teal AI treatment; everything else stays neutral. */
export const FeaturesGrid: FC = () => (
  <section id="features" className="scroll-mt-16 mx-auto max-w-6xl px-5 py-28 sm:px-8">
    <SectionHeading
      overline="What it does"
      title={
        <>
          Less searching. <em className="text-primary">More bidding.</em>
        </>
      }
      description="The work you'd do with ten browser tabs and a spreadsheet, done in the background and laid out for a decision. Anything written by AI is marked in teal, so you always know what to double-check."
    />

    <div className="mt-14 grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
      {LandingFeatures.map((f) => (
        <article key={f.title} className="group relative bg-card p-7 transition-colors hover:bg-surface-soft">
          <div className="flex items-center justify-between">
            <span className={cn("flex size-10 items-center justify-center rounded-lg", f.ai ? "bg-ai-soft text-ai" : "bg-primary-soft text-primary")}>
              <f.icon className="size-[18px]" aria-hidden />
            </span>
            {f.ai && <span className="rounded-full border border-ai-border px-2 py-0.5 text-overline text-ai">AI</span>}
          </div>
          <h3 className="mt-6 font-display text-[22px] leading-snug text-foreground">{f.title}</h3>
          <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">{f.description}</p>
        </article>
      ))}
    </div>
  </section>
);
