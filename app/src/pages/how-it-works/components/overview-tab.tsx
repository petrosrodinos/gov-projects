import type { FC } from "react";
import { SectionCard } from "@/components/ui/section-card";
import { cn } from "@/lib/utils";
import {
  HowItWorksAiFeatures,
  HowItWorksFlow,
  HowItWorksHelpers,
  HowItWorksIntroTags,
  HowItWorksLifecycle,
  HowItWorksSafeguards,
  HowItWorksSources,
  HowItWorksStory,
} from "@/config/constants/how-it-works/how-it-works.content";
import { ExplainerSection } from "./explainer-section";

/** Plain-language tour: tender lifecycle, the six-step flow, sources, services, an example, AI features and safeguards. */
export const OverviewTab: FC = () => (
  <div className="space-y-10">
    <div className="flex flex-wrap gap-2">
      {HowItWorksIntroTags.map((tag) => (
        <span key={tag} className="rounded-full bg-primary-soft px-3 py-1 text-xs font-medium text-primary">
          {tag}
        </span>
      ))}
    </div>

    <ExplainerSection
      overline="The life of a tender"
      title="Every public purchase goes through the same stages"
      description="The app follows a purchase from the first hint that it's coming until the money is paid. Early stages are your chance to act. Later stages become history you can learn from, such as who won and at what price."
    >
      <div className="overflow-x-auto pb-1">
        <ol className="flex min-w-[720px]">
          {HowItWorksLifecycle.map((stage) => (
            <li key={stage.title} className={cn("relative flex-1 border-t-[3px] px-2.5 pt-4", stage.actionable ? "border-status-active" : "border-status-awarded")}>
              <span
                aria-hidden
                className={cn("absolute -top-[8px] left-2.5 size-[13px] rounded-full border-[3px] bg-background", stage.actionable ? "border-status-active bg-status-active" : "border-status-awarded")}
              />
              <div className="text-[13px] font-semibold text-foreground">{stage.title}</div>
              <div className="text-caption text-muted-foreground">{stage.description}</div>
            </li>
          ))}
        </ol>
      </div>
      <div className="flex flex-wrap gap-4 text-caption text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-status-active" aria-hidden />
          You can still act
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-status-awarded" aria-hidden />
          Market history
        </span>
      </div>
    </ExplainerSection>

    <ExplainerSection
      overline="How it fits together"
      title="Six steps, from government website to your inbox"
      description="This runs on its own in the background. You only see the end result: a short list of tenders that matter to you."
    >
      <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {HowItWorksFlow.map((step, i) => (
          <li key={step.title} className="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-primary">{i + 1}</span>
              <step.icon className="size-4 text-muted-foreground" aria-hidden />
            </div>
            <h3 className="text-card-title text-foreground">{step.title}</h3>
            <p className="flex-1 text-[13px] text-muted-foreground">{step.description}</p>
            <span className="font-mono text-[11px] uppercase tracking-wide text-status-active">{step.who}</span>
          </li>
        ))}
      </ol>
    </ExplainerSection>

    <ExplainerSection
      overline="Where the information comes from"
      title="Official Greek government sources"
      description="All the tender data is public. The app only reads what anyone could see on these websites, and it never logs in or gets around any security."
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {HowItWorksSources.map((s) => (
          <div key={s.tag} className="flex min-w-0 flex-col gap-1.5 rounded-lg border border-t-[3px] border-border border-t-primary bg-card p-4">
            <span className="font-mono text-[11px] uppercase tracking-wide text-primary">{s.tag}</span>
            <h3 className="text-card-title text-foreground">{s.title}</h3>
            <p className="flex-1 text-[13px] text-muted-foreground">{s.description}</p>
            <span className="font-mono text-xs text-status-active">{s.frequency}</span>
          </div>
        ))}
      </div>
    </ExplainerSection>

    <ExplainerSection
      overline="The helpers behind the scenes"
      title="The services the app relies on"
      description="Besides the government sources, the app uses a handful of outside services. Each one does a single job."
    >
      <SectionCard flush>
        <ul className="divide-y divide-border">
          {HowItWorksHelpers.map((h) => (
            <li key={h.name} className="grid gap-1 px-4 py-4 sm:grid-cols-[220px_minmax(0,1fr)] sm:gap-4 sm:px-5">
              <div className="flex items-start gap-3">
                <h.icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                <div>
                  <div className="text-[14px] font-semibold text-foreground">{h.name}</div>
                  <div className="font-mono text-xs text-muted-foreground">{h.provider}</div>
                </div>
              </div>
              <p className="text-[13px] text-muted-foreground">
                <span className="font-medium text-foreground">{h.summary}</span> {h.description}
              </p>
            </li>
          ))}
        </ul>
      </SectionCard>
    </ExplainerSection>

    <section className="space-y-4 rounded-lg bg-surface-soft p-5 sm:p-6">
      <div className="space-y-1">
        <div className="text-overline text-muted-foreground">An example</div>
        <h2 className="text-section-title text-foreground">A cleaning company in Thessaloniki, one ordinary Tuesday</h2>
      </div>
      <ol className="max-w-3xl list-decimal space-y-2 pl-5 text-[14px] text-foreground marker:font-mono marker:text-primary">
        {HowItWorksStory.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
    </section>

    <ExplainerSection overline="What the AI does" title="Where AI shows up in the app">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {HowItWorksAiFeatures.map((f) => (
          <div key={f.title} className="min-w-0 space-y-1 rounded-lg border border-ai-border bg-ai-soft p-4">
            <h3 className="text-card-title text-ai">{f.title}</h3>
            <p className="text-[13px] text-foreground/80">{f.description}</p>
          </div>
        ))}
      </div>
    </ExplainerSection>

    <ExplainerSection overline="House rules" title="Built-in safeguards">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {HowItWorksSafeguards.map((r) => (
          <div key={r.title} className={cn("space-y-1 border-l-[3px] pl-3.5", r.warning ? "border-status-cancelled" : "border-status-active")}>
            <h3 className="text-card-title text-foreground">{r.title}</h3>
            <p className="text-[13px] text-muted-foreground">{r.description}</p>
          </div>
        ))}
      </div>
    </ExplainerSection>
  </div>
);
