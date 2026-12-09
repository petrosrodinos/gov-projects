import type { FC } from "react";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { HowItWorksSafeguards, HowItWorksSources } from "@/config/constants/how-it-works/how-it-works.content";
import { cn } from "@/lib/utils";
import { SectionHeading } from "./section-heading";

/** Official sources (with check cadence) and the trust guarantees, side by side in one section pair. */
export const SourcesAndSafeguards: FC = () => (
  <>
    <section id="sources" className="scroll-mt-16 mx-auto max-w-6xl px-5 py-28 sm:px-8">
      <SectionHeading
        overline="Where the data comes from"
        title={
          <>
            Official sources. <em className="text-primary">Nothing behind a login.</em>
          </>
        }
        description="All tender data is public. We only read what anyone could see on these portals, merge duplicates into one clean record, and keep a link back to the original."
      />
      <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {HowItWorksSources.map((s) => (
          <article key={s.tag} className="flex flex-col rounded-xl border border-border bg-card p-6">
            <span className="font-code text-[11px] tracking-wide text-primary uppercase">{s.tag}</span>
            <h3 className="mt-4 font-display text-[21px] leading-snug text-foreground">{s.title}</h3>
            <p className="mt-2 flex-1 text-[14px] leading-relaxed text-muted-foreground">{s.description}</p>
            <span className="mt-5 inline-flex items-center gap-2 border-t border-border pt-4 text-caption font-medium text-foreground">
              <span className="size-1.5 rounded-full bg-health-online" aria-hidden />
              {s.frequency}
            </span>
          </article>
        ))}
      </div>
    </section>

    <section className="bg-surface-soft">
      <div className="mx-auto max-w-6xl px-5 py-28 sm:px-8">
        <SectionHeading
          overline="Built to be trusted"
          title={
            <>
              Truth and analysis, <em className="text-primary">never confused.</em>
            </>
          }
          description="Official records are shown as they were published. AI output is always labelled and cites its sources. And a closed tender never looks like an open one."
        />
        <ul className="mt-14 grid gap-x-12 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {HowItWorksSafeguards.map((s) => {
            const Icon = s.warning ? ShieldAlert : ShieldCheck;
            return (
              <li key={s.title} className="flex gap-4">
                <Icon className={cn("mt-0.5 size-5 shrink-0", s.warning ? "text-warning" : "text-primary")} aria-hidden />
                <div>
                  <h3 className="text-[15px] font-semibold text-foreground">{s.title}</h3>
                  <p className="mt-1 text-[14px] leading-relaxed text-muted-foreground">{s.description}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  </>
);
