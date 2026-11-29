import type { FC } from "react";
import { Lock } from "lucide-react";
import { SectionCard } from "@/components/ui/section-card";
import { cn } from "@/lib/utils";
import {
  SourceMethodKindLabels,
  TechnicalAiFacts,
  TechnicalAssistantSteps,
  TechnicalDocumentSteps,
  TechnicalFreshness,
  TechnicalFreshnessIntro,
  TechnicalHttpSafeguards,
  TechnicalLimitations,
  TechnicalMatching,
  TechnicalPaths,
  TechnicalPipeline,
  TechnicalSearch,
  TechnicalSources,
  TechnicalStorage,
  type PipelineStepContent,
  type SourceMethodKind,
  type TechnicalCardContent,
} from "@/config/constants/how-it-works/how-it-works-technical.content";
import { useCanViewSensitive } from "../hooks/use-can-view-sensitive";
import { ExplainerSection } from "./explainer-section";
import { SensitiveBlock, SensitivePath, SensitiveTag } from "./sensitive";

/** Chip colour per fetch method (visual only — labels come from the content file). */
const KIND_TONE: Record<SourceMethodKind, string> = {
  API: "text-status-active bg-status-active/12",
  HIDDEN_ENDPOINT: "text-status-awarded bg-status-awarded/12",
  HTML_READER: "text-warning bg-warning-soft",
  NOT_FETCHED: "text-status-unknown bg-status-unknown/15",
};

/** Cards; `sensitive` ones are dropped for non-admins and framed + tagged for admins. */
const CardGrid: FC<{ items: TechnicalCardContent[]; columns?: 2 | 3 | 4 }> = ({ items, columns = 3 }) => {
  const canView = useCanViewSensitive();
  const visible = items.filter((c) => canView || !c.sensitive);
  return (
    <div className={cn("grid grid-cols-1 gap-3 sm:grid-cols-2", columns === 3 && "lg:grid-cols-3", columns === 4 && "lg:grid-cols-4")}>
      {visible.map((c) => (
        <div key={c.title} className={cn("flex min-w-0 flex-col gap-1.5 rounded-lg border bg-card p-4", c.sensitive ? "border-dashed border-warning/60" : "border-border")}>
          {c.sensitive && <SensitiveTag />}
          <h3 className="text-card-title text-foreground">{c.title}</h3>
          <p className="flex-1 text-[13px] text-muted-foreground">{c.description}</p>
          {c.path && <SensitivePath path={c.path} />}
        </div>
      ))}
    </div>
  );
};

const StepRow: FC<{ steps: PipelineStepContent[] }> = ({ steps }) => (
  <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
    {steps.map((s, i) => (
      <li key={s.title} className="min-w-0 space-y-1 border-l-[3px] border-primary pl-3.5">
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-xs text-primary">{i + 1}</span>
          <h3 className="text-card-title text-foreground">{s.title}</h3>
        </div>
        <p className="text-[13px] text-muted-foreground">{s.description}</p>
      </li>
    ))}
  </ol>
);

/** Technical tour: fetching, ingestion, storage, search, matching, RAG and the AI layer. Internal details are admin-only and marked sensitive. */
export const UnderTheHoodTab: FC = () => {
  const canView = useCanViewSensitive();

  return (
    <div className="space-y-10">
      <div className="max-w-3xl space-y-3">
        <p className="text-[14px] text-foreground">
          In short: mostly <strong>official APIs</strong> and public data, with <strong>one page reader</strong> for ESIDIS. Search is keyword-based in PostgreSQL. The AI assistant
          finds its material with database queries and keyword-ranked document pieces.
        </p>
        {canView && (
          <p className="flex items-start gap-2 rounded-md bg-warning-soft px-3 py-2 text-[13px] text-warning">
            <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            You're seeing internal details because you're a platform admin. Everything marked "Sensitive" is hidden from other users. Don't share screenshots of it outside the team.
          </p>
        )}
      </div>

      <ExplainerSection overline="Getting the data" title="APIs, public data and one page reader" description="Each source has its own adapter and runs on a timer (Athens time)." path={TechnicalPaths.adapters}>
        <SectionCard flush>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[13px]">
              <thead className="bg-surface-soft text-caption text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium sm:px-5">Source</th>
                  <th className="px-4 py-2.5 font-medium">How we get it</th>
                  <th className="px-4 py-2.5 font-medium">Method</th>
                  <th className="px-4 py-2.5 font-medium sm:pr-5">Schedule</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {TechnicalSources.map((s) => (
                  <tr key={s.name} className="align-top">
                    <td className="px-4 py-3 font-medium text-foreground sm:px-5">{s.name}</td>
                    <td className="space-y-2 px-4 py-3 text-muted-foreground">
                      <p>{s.method}</p>
                      {canView && s.adminNote && (
                        <div className="space-y-1.5 rounded-md border border-dashed border-warning/60 p-2.5">
                          <SensitiveTag />
                          <p className="text-[12px]">{s.adminNote}</p>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn("inline-flex whitespace-nowrap rounded-full px-2 py-[3px] text-xs font-medium", KIND_TONE[s.kind])}>{SourceMethodKindLabels[s.kind]}</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-muted-foreground sm:pr-5">{s.schedule}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
        <SensitiveBlock>
          <div className="space-y-1">
            <h3 className="text-card-title text-foreground">One shared HTTP client for every source</h3>
            <SensitivePath path={TechnicalPaths.httpClient} />
          </div>
          <ul className="grid gap-2 text-[13px] text-muted-foreground sm:grid-cols-2">
            {TechnicalHttpSafeguards.map((s) => (
              <li key={s} className="flex gap-2">
                <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-status-active" aria-hidden />
                {s}
              </li>
            ))}
          </ul>
        </SensitiveBlock>
      </ExplainerSection>

      <ExplainerSection overline="Ingestion" title="From raw record to one clean tender" path={TechnicalPaths.ingestion}>
        <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TechnicalPipeline.map((s, i) => (
            <li key={s.title} className="flex min-w-0 flex-col gap-1.5 rounded-lg border border-border bg-card p-4">
              <span className="font-mono text-xs text-primary">{i + 1}</span>
              <h3 className="text-card-title text-foreground">{s.title}</h3>
              <p className="text-[13px] text-muted-foreground">{s.description}</p>
            </li>
          ))}
        </ol>
      </ExplainerSection>

      <ExplainerSection overline="Storage" title="Where it all lives">
        <CardGrid items={TechnicalStorage} />
      </ExplainerSection>

      <ExplainerSection overline="Data freshness and storage" title="Stored, not fetched live" description={TechnicalFreshnessIntro} path={TechnicalPaths.persistence}>
        <CardGrid items={TechnicalFreshness} columns={canView ? 4 : 2} />
      </ExplainerSection>

      <ExplainerSection overline="Search" title="Three ways to search">
        <CardGrid items={TechnicalSearch} />
      </ExplainerSection>

      <ExplainerSection overline="Matching" title="How a tender gets matched to a project" path={TechnicalPaths.matching}>
        <CardGrid items={TechnicalMatching} columns={canView ? 4 : 3} />
      </ExplainerSection>

      <ExplainerSection overline="RAG" title="How the AI reads documents and answers questions">
        <div className="space-y-6">
          <SectionCard title="Tender documents" description={<SensitivePath path={TechnicalPaths.documents} />}>
            <StepRow steps={TechnicalDocumentSteps} />
          </SectionCard>
          <SectionCard title="The AI assistant" description={<SensitivePath path={TechnicalPaths.assistant} />}>
            <StepRow steps={TechnicalAssistantSteps} />
          </SectionCard>
        </div>
      </ExplainerSection>

      <ExplainerSection overline="The AI layer" title="One service for every AI call" path={TechnicalPaths.ai}>
        <CardGrid items={TechnicalAiFacts} columns={canView ? 4 : 3} />
      </ExplainerSection>

      {canView && (
        <ExplainerSection overline="Known limitations" title="What could be better">
          <SensitiveBlock>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {TechnicalLimitations.map((l) => (
                <div key={l.title} className="space-y-1 border-l-[3px] border-warning pl-3.5">
                  <h3 className="text-card-title text-foreground">{l.title}</h3>
                  <p className="text-[13px] text-muted-foreground">{l.description}</p>
                </div>
              ))}
            </div>
          </SensitiveBlock>
        </ExplainerSection>
      )}
    </div>
  );
};
