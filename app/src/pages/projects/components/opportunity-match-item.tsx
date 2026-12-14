import type { FC } from "react";
import { Link } from "react-router-dom";
import { Building2, Eye, EyeOff, MapPin, RotateCcw, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { InvitationOnlyBadge } from "@/components/ui/invitation-only-badge";
import { ScorePill } from "@/components/ui/score-pill";
import { DeadlineIndicator } from "@/components/ui/deadline-indicator";
import { Money } from "@/components/ui/data-unavailable";
import { CpvTagList } from "@/components/ui/cpv-tag";
import { AiBadge, AiList, AiPanel } from "@/components/ui/ai-panel";
import { AiLanguagePicker } from "@/components/ui/ai-language-picker";
import { useAiLanguage } from "@/hooks/use-ai-language";
import { getLanguageLabel } from "@/config/constants/dropdowns/users/language.options";
import type { Language } from "@/features/user/interfaces/user.interface";
import { ExplainWhy, FactorBreakdown } from "@/components/ui/explain-why";
import type { ProjectMatch } from "@/features/projects/interfaces/projects.interfaces";
import type { OpportunityListItem } from "@/features/procurement/interfaces/procurement.interfaces";
import { RiskLevelFormOptions, MatchStatusFormOptions } from "@/config/constants/dropdowns/procurement/workflow-form.options";
import { getRegionLabel } from "@/config/constants/dropdowns/shared/region.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { formatRelative } from "@/lib/format";
import { Routes } from "@/routes/routes";

const RISK_TONE: Record<string, string> = {
  LOW: "text-success bg-success/12",
  MEDIUM: "text-warning bg-warning/12",
  HIGH: "text-danger bg-danger/12",
};

export const RiskPill: FC<{ risk: string | null | undefined }> = ({ risk }) =>
  risk ? <span className={cn("inline-flex items-center rounded-sm px-1.5 py-0.5 text-[11px] font-semibold", RISK_TONE[risk] ?? "bg-muted text-muted-foreground")}>{getDropdownOptionLabel(RiskLevelFormOptions, risk)}</span> : null;

const isClosed = (o: OpportunityListItem) => o.status !== "ACTIVE" && o.status !== "UPCOMING";

/** Compact opportunity row for short lists (overview top matches). */
export const OpportunityCompactItem: FC<{ match: ProjectMatch }> = ({ match }) => {
  const o = match.opportunity;
  return (
    <Link to={Routes.opportunities.detail(o.id)} className="flex items-start gap-3 rounded-md px-2 py-2.5 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <ScorePill score={match.score} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="line-clamp-2 text-sm font-medium" title={o.title}>
          {o.title}
        </p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <StatusBadge status={o.status} />
          {o.invitation_only && <InvitationOnlyBadge />}
          <DeadlineIndicator deadline={o.submission_deadline} closed={isClosed(o)} compact />
        </div>
      </div>
      <Money value={o.estimated_value} compact className="shrink-0 text-[13px]" />
    </Link>
  );
};

interface OpportunityMatchItemProps {
  match: ProjectMatch;
  canEdit: boolean;
  onStatusChange: (status: "SEEN" | "DISMISSED" | "NEW") => void;
  /** Explain (or re-explain) the match in the picked language. */
  onExplain: (language: Language) => void;
  explaining?: boolean;
  updating?: boolean;
}

/** Ranked match card: status, deadline, value, CPV, score + risk, explainability and triage actions. */
export const OpportunityMatchItem: FC<OpportunityMatchItemProps> = ({ match, canEdit, onStatusChange, onExplain, explaining, updating }) => {
  const o = match.opportunity;
  const ex = match.explanation;
  const [language, setLanguage] = useAiLanguage();
  const factors = match.breakdown?.factors ?? [];
  const location = [o.city, getRegionLabel(o.region_code)].filter(Boolean).join(", ");

  return (
    <article className={cn("rounded-lg border border-border bg-card p-4", match.status === "NEW" && "border-l-4 border-l-primary", match.status === "DISMISSED" && "opacity-75")}>
      <div className="flex gap-4">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <StatusBadge status={o.status} />
            {o.invitation_only && <InvitationOnlyBadge />}
            <DeadlineIndicator deadline={o.submission_deadline} closed={isClosed(o)} />
            {match.status !== "SEEN" && <span className={cn("text-[11px] font-semibold uppercase", match.status === "NEW" ? "text-primary" : "text-muted-foreground")}>{getDropdownOptionLabel(MatchStatusFormOptions, match.status)}</span>}
          </div>
          <Link to={Routes.opportunities.detail(o.id)} className="text-card-title line-clamp-2 break-words hover:text-primary hover:underline" title={o.title}>
            {o.title}
          </Link>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
            {o.authority && (
              <span className="inline-flex min-w-0 items-center gap-1">
                <Building2 className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">{o.authority.name}</span>
              </span>
            )}
            {location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5 shrink-0" aria-hidden />
                {location}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <Money value={o.estimated_value} className="text-sm font-medium" caption="excl. VAT" />
            <CpvTagList codes={o.cpv_codes} />
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5 text-right">
          <ScorePill score={match.score} label="Match" />
          <RiskPill risk={match.risk_level ?? ex?.risk_level} />
          {match.generated_by_ai && <AiBadge>AI-scored</AiBadge>}
        </div>
      </div>

      <ExplainWhy className="mt-3" summary={ex?.why?.[0] ?? (factors.length ? `${factors.length} scoring factors` : undefined)}>
        {factors.length > 0 ? <FactorBreakdown factors={factors} /> : <p className="text-muted-foreground">No rule-based breakdown is available for this match.</p>}
        {match.breakdown?.semantic_similarity !== null && match.breakdown?.semantic_similarity !== undefined && (
          <p className="text-caption text-muted-foreground">Semantic similarity to your AI criteria: {Math.round(match.breakdown.semantic_similarity * 100)}%</p>
        )}
        {ex ? (
          <AiPanel title="AI match explanation" model={match.explanation_language ? getLanguageLabel(match.explanation_language) : undefined} generatedAt={match.generated_at} className="mt-2">
            <AiList items={ex.why} tone="success" />
            {(ex.budget_fit || ex.geographic_fit || ex.deadline_fit || ex.capability_fit) && (
              <dl className="grid gap-2 text-[13px] sm:grid-cols-2">
                {[
                  ["Budget fit", ex.budget_fit],
                  ["Geographic fit", ex.geographic_fit],
                  ["Deadline fit", ex.deadline_fit],
                  ["Capability fit", ex.capability_fit],
                ]
                  .filter(([, v]) => !!v)
                  .map(([k, v]) => (
                    <div key={k}>
                      <dt className="font-medium">{k}</dt>
                      <dd className="text-muted-foreground">{v}</dd>
                    </div>
                  ))}
              </dl>
            )}
            {ex.potential_problems?.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-overline text-muted-foreground">Potential problems</p>
                <AiList items={ex.potential_problems} tone="warning" />
              </div>
            )}
            {ex.missing_requirements?.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-overline text-muted-foreground">Missing requirements</p>
                <AiList items={ex.missing_requirements} tone="warning" />
              </div>
            )}
          </AiPanel>
        ) : (
          <p className="text-caption text-muted-foreground">No AI explanation yet. Ask the AI to explain how well this opportunity fits your organization.</p>
        )}
      </ExplainWhy>

      <footer className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-caption text-muted-foreground">Matched {formatRelative(match.generated_at)}</span>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button asChild variant="ghost" size="sm">
            <Link to={Routes.opportunities.detail(o.id)}>View</Link>
          </Button>
          {canEdit && (
            <>
              {match.status === "NEW" && (
                <Button variant="ghost" size="sm" onClick={() => onStatusChange("SEEN")} disabled={updating}>
                  <Eye /> Mark seen
                </Button>
              )}
              {match.status === "DISMISSED" ? (
                <Button variant="ghost" size="sm" onClick={() => onStatusChange("SEEN")} disabled={updating}>
                  <RotateCcw /> Restore
                </Button>
              ) : (
                <Button variant="ghost" size="sm" onClick={() => onStatusChange("DISMISSED")} disabled={updating}>
                  <EyeOff /> Dismiss
                </Button>
              )}
              <AiLanguagePicker value={language} onChange={setLanguage} disabled={explaining} label="Explanation language" />
              <Button variant="ai" size="sm" onClick={() => onExplain(language)} loading={explaining}>
                {!explaining && <Sparkles />} {explaining ? "Analyzing…" : ex ? "Re-explain with AI" : "Explain with AI"}
              </Button>
            </>
          )}
        </div>
      </footer>
    </article>
  );
};
