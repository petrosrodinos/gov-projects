import type { FC } from "react";
import { RefreshCw, Sparkles } from "lucide-react";
import { AiList, AiPanel } from "@/components/ui/ai-panel";
import { AiLanguagePicker } from "@/components/ui/ai-language-picker";
import { useAiLanguage } from "@/hooks/use-ai-language";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SectionCard } from "@/components/ui/section-card";
import { OpportunityMutationKeys, useIsOpportunityMutating, useRunOpportunitySummary } from "@/features/opportunities/hooks/use-opportunities";
import type { OpportunityDetail } from "@/features/opportunities/interfaces/opportunities.interfaces";

const AiSkeleton: FC = () => (
  <div className="space-y-2 rounded-lg border border-ai-border bg-ai-soft p-4" aria-label="Generating AI analysis">
    <Skeleton className="h-4 w-32" />
    <Skeleton className="h-4 w-full" />
    <Skeleton className="h-4 w-5/6" />
    <Skeleton className="h-4 w-2/3" />
  </div>
);
export { AiSkeleton };

const Block: FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="space-y-1.5">
    <h3 className="text-overline text-muted-foreground">{title}</h3>
    {children}
  </div>
);

/**
 * AI summary: shown when it exists; generated only on explicit click (never on page load). Each language is stored
 * separately: the picker shows the summary in that language, or offers to generate it.
 */
export const AiSummaryPanel: FC<{ opportunity: OpportunityDetail }> = ({ opportunity }) => {
  const [language, setLanguage] = useAiLanguage();
  const run = useRunOpportunitySummary(opportunity.id);
  const running = useIsOpportunityMutating(OpportunityMutationKeys.summary(opportunity.id));
  const analysis = opportunity.analysis.summary[language];

  if (running && !analysis) return <AiSkeleton />;

  if (!analysis) {
    return (
      <SectionCard title="AI summary" description="A plain-language summary of the notice and its documents, with risks and next steps.">
        <div className="flex flex-wrap items-center gap-2">
          <AiLanguagePicker value={language} onChange={setLanguage} label="Summary language" />
          <Button type="button" variant="ai" onClick={() => run.mutate({ language })}>
            <Sparkles /> Summarize
          </Button>
        </div>
      </SectionCard>
    );
  }

  const c = analysis.content;
  return (
    <AiPanel
      title="AI summary"
      model={analysis.model}
      generatedAt={analysis.generated_at}
      stale={analysis.is_stale}
      language={language}
      onLanguageChange={setLanguage}
      languageDisabled={running}
      actions={
        <Button type="button" variant="ghost" size="sm" className="h-7 text-ai hover:text-ai" loading={running} onClick={() => run.mutate({ force: true, language })} aria-label="Regenerate AI summary">
          {!running && <RefreshCw />} {analysis.is_stale ? "Regenerate" : "Refresh"}
        </Button>
      }
    >
      <p className="whitespace-pre-line leading-relaxed">{c.summary}</p>
      <div className="grid gap-4 md:grid-cols-2">
        {c.key_points?.length > 0 && (
          <Block title="Key points">
            <AiList items={c.key_points} />
          </Block>
        )}
        {c.important_requirements?.length > 0 && (
          <Block title="Important requirements">
            <AiList items={c.important_requirements} />
          </Block>
        )}
        {c.risks?.length > 0 && (
          <Block title="Risks">
            <AiList items={c.risks} tone="warning" />
          </Block>
        )}
        {c.recommended_next_actions?.length > 0 && (
          <Block title="Recommended next actions">
            <AiList items={c.recommended_next_actions} tone="success" />
          </Block>
        )}
      </div>
      {c.data_gaps?.length > 0 && (
        <Block title="Data gaps">
          <AiList items={c.data_gaps} />
        </Block>
      )}
      {typeof c.documents_used === "number" && <p className="text-caption text-muted-foreground">{c.documents_used > 0 ? `Based on ${c.documents_used} document excerpt(s) and the notice metadata.` : "No document text was available — based on notice metadata only."}</p>}
    </AiPanel>
  );
};
