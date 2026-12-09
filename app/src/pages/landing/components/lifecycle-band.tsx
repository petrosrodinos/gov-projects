import type { FC } from "react";
import { HowItWorksLifecycle } from "@/config/constants/how-it-works/how-it-works.content";
import { cn } from "@/lib/utils";
import { Meander } from "./meander";

/** Deep-navy band: the seven procurement stages, split into "you can act" and "market history". */
export const LifecycleBand: FC = () => (
  <section id="lifecycle" className="scroll-mt-16 bg-brand-deep text-white">
    <Meander className="text-brand-mist/30" />
    <div className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
      <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:items-end">
        <div>
          <p className="text-overline text-brand-mist">The life of a tender</p>
          <h2 className="mt-4 font-display text-[38px] leading-[1.08] tracking-[-0.015em] sm:text-[46px]">
            From the first hint <em className="text-brand-mist">to the final payment.</em>
          </h2>
        </div>
        <p className="text-[16px] leading-relaxed text-white/70">
          Most tools stop at the open tender. We follow every purchase through all seven stages. Early stages are your chance to act; later ones become market history you can learn from: who won, against whom, and at what price.
        </p>
      </div>

      <ol className="mt-16 grid grid-cols-2 gap-y-10 sm:grid-cols-4 lg:grid-cols-7">
        {HowItWorksLifecycle.map((stage, i) => (
          <li key={stage.title} className="relative pr-4">
            <div className={cn("mb-5 h-px", stage.actionable ? "bg-status-active" : "bg-brand-mist/40")} />
            <span
              aria-hidden
              className={cn("absolute top-[-5px] left-0 size-[11px] rounded-full border-2", stage.actionable ? "border-status-active bg-status-active" : "border-brand-mist/60 bg-brand-deep")}
            />
            <span className="font-code text-[11px] text-white/40">0{i + 1}</span>
            <p className="mt-1 font-display text-[22px] leading-tight">{stage.title}</p>
            <p className="mt-1.5 text-[13px] leading-snug text-white/60">{stage.description}</p>
          </li>
        ))}
      </ol>

      <div className="mt-12 flex flex-wrap gap-6 text-caption text-white/60">
        <span className="inline-flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-status-active" aria-hidden />
          You can still act
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="size-2.5 rounded-full border-2 border-brand-mist/60" aria-hidden />
          Market history
        </span>
      </div>
    </div>
    <Meander className="text-brand-mist/30" />
  </section>
);
