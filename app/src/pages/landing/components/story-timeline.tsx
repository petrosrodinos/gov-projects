import type { FC } from "react";
import { HowItWorksStory } from "@/config/constants/how-it-works/how-it-works.content";
import { LandingStoryStamps } from "@/config/constants/landing/landing.content";
import { SectionHeading } from "./section-heading";

/** "One tender, start to finish": the How-it-works example story as a time-stamped log. */
export const StoryTimeline: FC = () => (
  <section id="story" className="scroll-mt-16 border-y border-border bg-card">
    <div className="mx-auto max-w-6xl px-5 py-28 sm:px-8">
      <SectionHeading
        overline="A day with it"
        title={
          <>
            One cleaning tender, <em className="text-primary">start to finish.</em>
          </>
        }
        description="A small cleaning company in Central Macedonia. A hospital publishes a tender at nine in the morning. Here's what happens next."
      />

      <ol className="mt-16 border-l border-border">
        {HowItWorksStory.map((line, i) => (
          <li key={line} className="group relative grid gap-2 pb-10 pl-8 last:pb-0 sm:grid-cols-[140px_1fr] sm:gap-8">
            <span aria-hidden className="absolute top-[7px] -left-[5px] size-[9px] rounded-full border-2 border-primary bg-card transition-colors group-hover:bg-primary" />
            <span className="font-code text-[12px] tracking-wide text-primary uppercase">{LandingStoryStamps[i]}</span>
            <p className="max-w-2xl text-[16px] leading-relaxed text-body">{line}</p>
          </li>
        ))}
      </ol>
    </div>
  </section>
);
