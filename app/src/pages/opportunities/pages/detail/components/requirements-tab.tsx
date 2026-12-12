import type { FC } from "react";
import { ListChecks, RefreshCw, Sparkles } from "lucide-react";
import { AiPanel } from "@/components/ui/ai-panel";
import { AiLanguagePicker } from "@/components/ui/ai-language-picker";
import { useAiLanguage } from "@/hooks/use-ai-language";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { EspdAssessmentOptions, RequirementCategoryOptions } from "@/config/constants/dropdowns/procurement/opportunity-detail.options";
import { OpportunityMutationKeys, useIsOpportunityMutating, useRunOpportunityRequirements } from "@/features/opportunities/hooks/use-opportunities";
import type { OpportunityDetail } from "@/features/opportunities/interfaces/opportunities.interfaces";
import { SourcedItemList } from "./sourced-item-list";
import { AiSkeleton } from "./ai-summary-panel";

/** AI requirements extraction grouped by category, every item with its source reference. */
export const RequirementsTab: FC<{ opportunity: OpportunityDetail }> = ({ opportunity }) => {
  const [language, setLanguage] = useAiLanguage();
  const run = useRunOpportunityRequirements(opportunity.id);
  const running = useIsOpportunityMutating(OpportunityMutationKeys.requirements(opportunity.id));
  const analysis = opportunity.analysis.requirements[language];

  if (!analysis) {
    if (running) return <AiSkeleton />;
    return (
      <div className="rounded-lg border border-border bg-card">
        <EmptyState
          icon={ListChecks}
          title="Requirements not analysed yet"
          description="AI reads the notice and up to three tender documents to extract technical, eligibility, experience, financial and submission requirements — each with a page reference."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <AiLanguagePicker value={language} onChange={setLanguage} label="Requirements language" />
              <Button variant="ai" onClick={() => run.mutate({ language })}>
                <Sparkles /> Analyze requirements
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  const c = analysis.content;
  const total = RequirementCategoryOptions.reduce((n, cat) => n + (c[cat.id]?.length ?? 0), 0);

  return (
    <AiPanel
      title="AI requirements extraction"
      model={analysis.model}
      generatedAt={analysis.generated_at}
      stale={analysis.is_stale}
      language={language}
      onLanguageChange={setLanguage}
      languageDisabled={running}
      actions={
        <Button type="button" variant="ghost" size="sm" className="h-7 text-ai hover:text-ai" loading={running} onClick={() => run.mutate({ force: true, language })}>
          {!running && <RefreshCw />} {analysis.is_stale ? "Re-analyze" : "Refresh"}
        </Button>
      }
    >
      <div className="rounded-md border border-ai-border bg-card/60 p-3 text-[13px]">
        <p>
          <span className="font-medium">Coverage: </span>
          {c.coverage_note}
        </p>
        <p className="mt-1 text-caption text-muted-foreground">
          {total} requirement(s) found · {getDropdownOptionLabel(EspdAssessmentOptions, c.espd_required)}
          {typeof c.documents_used === "number" && ` · ${c.documents_used} document excerpt(s) analysed`}
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {RequirementCategoryOptions.map((cat) => (
          <section key={cat.id} className="min-w-0 space-y-2 rounded-md border border-ai-border/70 bg-card p-3" aria-label={cat.label}>
            <header>
              <h3 className="text-[13px] font-semibold text-foreground">
                {cat.label} <span className="font-normal tabular-nums text-muted-foreground">({c[cat.id]?.length ?? 0})</span>
              </h3>
              <p className="text-caption text-muted-foreground">{cat.description}</p>
            </header>
            <SourcedItemList items={c[cat.id]} empty="Not stated in the analysed sources." />
          </section>
        ))}
      </div>
    </AiPanel>
  );
};
