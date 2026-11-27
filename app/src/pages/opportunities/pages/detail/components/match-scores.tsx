import type { FC } from "react";
import { Link } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { ScorePill } from "@/components/ui/score-pill";
import { ExplainWhy, FactorBreakdown } from "@/components/ui/explain-why";
import { AiList, AiPanel } from "@/components/ui/ai-panel";
import { Button } from "@/components/ui/button";
import { Routes } from "@/routes/routes";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { RiskLevelFormOptions } from "@/config/constants/dropdowns/procurement/workflow-form.options";
import { cn } from "@/lib/utils";
import { useExplainProjectMatch } from "@/features/projects/hooks/use-projects";
import type { OpportunityMatchDetail } from "@/features/opportunities/interfaces/opportunities.interfaces";

const RISK_TONE: Record<string, string> = { LOW: "text-success", MEDIUM: "text-warning", HIGH: "text-danger" };

const MatchRow: FC<{ match: OpportunityMatchDetail; canEdit: boolean }> = ({ match, canEdit }) => {
  const explain = useExplainProjectMatch();
  const factors = match.breakdown?.factors ?? [];
  const ex = match.explanation;
  return (
    <li className="space-y-2.5 border-b border-border pb-4 last:border-0 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link to={Routes.projects.detail(match.project.id)} className="text-[13px] font-medium text-foreground hover:text-primary hover:underline">
            {match.project.name}
          </Link>
          {match.risk_level && <p className={cn("text-caption font-medium", RISK_TONE[match.risk_level])}>{getDropdownOptionLabel(RiskLevelFormOptions, match.risk_level)}</p>}
        </div>
        <ScorePill score={match.score} label="Match" showBar className="w-20 items-end text-right" />
      </div>
      {factors.length > 0 && (
        <ExplainWhy summary={`rule score ${match.rule_score}${match.ai_score !== null ? ` · AI ${match.ai_score}` : ""}`}>
          <FactorBreakdown factors={factors} />
          {match.breakdown?.semantic_similarity != null && <p className="text-caption text-muted-foreground">Semantic similarity to the project profile: {Math.round(match.breakdown.semantic_similarity * 100)}%</p>}
        </ExplainWhy>
      )}
      {ex ? (
        <AiPanel title="AI match explanation" model={match.model} generatedAt={match.generated_at} hideDisclaimer className="p-3">
          <AiList items={ex.why} tone="success" />
          {(ex.potential_problems.length > 0 || ex.missing_requirements.length > 0) && <AiList items={[...ex.potential_problems, ...ex.missing_requirements]} tone="warning" />}
          <dl className="grid gap-1.5 text-caption">
            {[
              ["Budget", ex.budget_fit],
              ["Geography", ex.geographic_fit],
              ["Deadline", ex.deadline_fit],
              ["Capability", ex.capability_fit],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="inline font-medium text-foreground">{k}: </dt>
                <dd className="inline text-muted-foreground">{v}</dd>
              </div>
            ))}
          </dl>
        </AiPanel>
      ) : null}
      {canEdit && (
        <Button type="button" variant="ai" size="sm" className="w-full" loading={explain.isPending} onClick={() => explain.mutate({ projectId: match.project.id, matchId: match.id })}>
          {!explain.isPending && <Sparkles />}
          {explain.isPending ? "Analyzing…" : ex ? "Refresh AI explanation" : "Explain with AI"}
        </Button>
      )}
    </li>
  );
};

/** Match score per project with factor breakdown and on-demand AI explanation. */
export const MatchScores: FC<{ matches: OpportunityMatchDetail[]; canEdit: boolean }> = ({ matches, canEdit }) => {
  if (!matches.length) return <p className="text-[13px] text-muted-foreground">Not matched to any of your projects yet. Matching runs automatically when projects or filters change.</p>;
  return (
    <ul className="space-y-4">
      {matches.map((m) => (
        <MatchRow key={m.id} match={m} canEdit={canEdit} />
      ))}
    </ul>
  );
};
