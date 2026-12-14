import type { FC } from "react";
import { useNavigate } from "react-router-dom";
import { Calculator, FileText, MessageSquareText, Sparkles } from "lucide-react";
import { SectionCard, Field, FieldList } from "@/components/ui/section-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { INVITATION_ONLY_HINT, InvitationOnlyBadge } from "@/components/ui/invitation-only-badge";
import { WhereToSubmit } from "./where-to-submit";
import { DeadlineIndicator } from "@/components/ui/deadline-indicator";
import { DataUnavailable, Money } from "@/components/ui/data-unavailable";
import { DecisionBadge } from "@/components/ui/decision-badge";
import { WorkflowStepper } from "@/components/ui/workflow-stepper";
import { Button } from "@/components/ui/button";
import { SaveItemButton } from "@/features/saved-items/components/save-item-button";
import { AiLanguagePicker } from "@/components/ui/ai-language-picker";
import { useAiLanguage } from "@/hooks/use-ai-language";
import { Routes } from "@/routes/routes";
import { useUiStore } from "@/stores/ui";
import { formatDate, formatDateTime } from "@/lib/format";
import { ProcurementStatusDescriptionOptions } from "@/config/constants/dropdowns/procurement/procurement-status-form.options";
import { WorkflowStatusFormOptions } from "@/config/constants/dropdowns/procurement/workflow-form.options";
import { OpportunityMutationKeys, useCreateBidAnalysis, useCreatePriceAnalysis, useCreateProposalForOpportunity, useIsOpportunityMutating, useUpdateOpportunityTracking } from "@/features/opportunities/hooks/use-opportunities";
import type { OpportunityDetail, OpportunityDetailTab } from "@/features/opportunities/interfaces/opportunities.interfaces";
import type { WorkflowStatus } from "@/features/procurement/interfaces/procurement.interfaces";
import { AssigneePicker } from "@/pages/opportunities/components/assignee-picker";
import { useCanEdit } from "@/pages/opportunities/hooks/use-can-edit";
import { MatchScores } from "./match-scores";

const DateValue: FC<{ value: string | null }> = ({ value }) => (value ? <span className="tabular-nums">{formatDate(value)}</span> : <DataUnavailable />);

/** 360px right rail: status, key dates, value, match scores, team workspace, actions. Moves above content on mobile. */
export const DetailRail: FC<{ opportunity: OpportunityDetail; onNavigateTab: (tab: OpportunityDetailTab) => void }> = ({ opportunity: o, onNavigateTab }) => {
  const navigate = useNavigate();
  const canEdit = useCanEdit();
  const openAssistant = useUiStore((s) => s.openAssistant);
  const tracking = useUpdateOpportunityTracking();
  const bid = useCreateBidAnalysis(o.id);
  const price = useCreatePriceAnalysis(o.id);
  const proposal = useCreateProposalForOpportunity();
  const [language, setLanguage] = useAiLanguage();
  const bidRunning = useIsOpportunityMutating(OpportunityMutationKeys.bidAnalysis(o.id));
  const priceRunning = useIsOpportunityMutating(OpportunityMutationKeys.priceAnalysis(o.id));
  const t = o.tracking;
  const bestProject = o.matches[0]?.project.id;
  const closedDeadline = !o.is_biddable && o.status !== "UPCOMING";

  return (
    <div className="space-y-4">
      <SectionCard title="Status & key dates">
        <div className="mb-3 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge status={o.status} />
            {o.invitation_only && <InvitationOnlyBadge />}
          </div>
          <p className="text-caption text-muted-foreground">
            {o.is_biddable && o.invitation_only ? INVITATION_ONLY_HINT : o.is_biddable ? "Accepting offers until the submission deadline." : ProcurementStatusDescriptionOptions[o.status]}
          </p>
        </div>
        <FieldList>
          <Field label="Submission deadline">
            <DeadlineIndicator deadline={o.submission_deadline} closed={closedDeadline} />
          </Field>
          <Field label="Published">
            <DateValue value={o.published_at} />
          </Field>
          {(o.award_date || o.status === "AWARDED") && (
            <Field label="Award date">
              <DateValue value={o.award_date} />
            </Field>
          )}
          {(o.contract_date || o.status === "CONTRACTED") && (
            <Field label="Contract date">
              <DateValue value={o.contract_date} />
            </Field>
          )}
          {o.cancelled_at && (
            <Field label="Cancelled">
              <DateValue value={o.cancelled_at} />
            </Field>
          )}
        </FieldList>
      </SectionCard>

      {o.is_biddable && <WhereToSubmit opportunity={o} />}

      <SectionCard title="Value">
        <FieldList>
          <Field label="Estimated value (excl. VAT)">
            <Money value={o.estimated_value} className="text-base font-semibold" />
          </Field>
          <Field label="Estimated value (incl. VAT)">
            <Money value={o.estimated_value_with_vat} />
          </Field>
          {(o.award_value !== null || ["AWARDED", "CONTRACTED", "PAID"].includes(o.status)) && (
            <Field label="Award value">
              <Money value={o.award_value} />
            </Field>
          )}
        </FieldList>
      </SectionCard>

      <SectionCard title="Match score" description="Per project · rule-based, refined by AI on request">
        <MatchScores matches={o.matches} canEdit={canEdit} />
      </SectionCard>

      <SectionCard title="Team workspace" description={canEdit ? undefined : "Read-only — viewers cannot change the workflow"}>
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-caption text-muted-foreground">Team bid decision</span>
            {t?.bid_decision ? (
              <span className="flex items-center gap-2">
                <DecisionBadge decision={t.bid_decision} />
                {t.decided_at && <span className="text-caption text-muted-foreground">{formatDate(t.decided_at)}</span>}
              </span>
            ) : (
              <span className="text-caption text-muted-foreground">Not decided</span>
            )}
          </div>
          <div className="space-y-1.5">
            <span className="text-caption text-muted-foreground" id="assignee-label">
              Assignee
            </span>
            <AssigneePicker
              variant="full"
              value={t?.assignee}
              disabled={!canEdit}
              loading={tracking.isPending && tracking.variables?.assignee_id !== undefined}
              onChange={(userId) => tracking.mutate({ id: o.id, assignee_id: userId })}
            />
          </div>
          <SaveItemButton variant="block" type="opportunity" id={o.id} saved={o.is_saved} />
          <div className="space-y-1.5">
            <span className="text-caption text-muted-foreground">Workflow</span>
            <WorkflowStepper
              steps={WorkflowStatusFormOptions}
              current={t?.workflow_status ?? "NEW"}
              disabled={!canEdit || tracking.isPending}
              onSelect={canEdit ? (status) => status !== (t?.workflow_status ?? "NEW") && tracking.mutate({ id: o.id, workflow_status: status as WorkflowStatus }) : undefined}
              className="flex-wrap gap-y-2"
            />
            {t?.updated_at && <p className="text-caption text-muted-foreground">Last updated {formatDateTime(t.updated_at)}</p>}
          </div>
        </div>
      </SectionCard>

      <SectionCard title="AI actions" description="AI output is guidance — verify against the official documents." actions={canEdit ? <AiLanguagePicker value={language} onChange={setLanguage} label="Language of AI actions" /> : undefined}>
        <div className="grid gap-2">
          <Button type="button" variant="ai" onClick={() => openAssistant({ opportunity_id: o.id, label: o.title })}>
            <MessageSquareText /> Ask AI about this opportunity
          </Button>
          {canEdit && (
            <>
              <Button
                type="button"
                variant="ai"
                loading={bidRunning}
                disabled={!o.is_biddable}
                title={o.is_biddable ? undefined : "Only active opportunities with an open deadline can be analysed for bidding"}
                onClick={() => {
                  bid.mutate({ projectId: bestProject, language });
                  onNavigateTab("bid");
                }}
              >
                {!bidRunning && <Sparkles />} {bidRunning ? "Analyzing…" : "Run bid analysis"}
              </Button>
              <Button
                type="button"
                variant="ai"
                loading={priceRunning}
                onClick={() => {
                  price.mutate(language);
                  onNavigateTab("pricing");
                }}
              >
                {!priceRunning && <Calculator />} {priceRunning ? "Analyzing…" : "Recommend price"}
              </Button>
              <Button
                type="button"
                variant="ai"
                loading={proposal.isPending}
                disabled={!o.is_biddable}
                title={o.is_biddable ? undefined : "Proposals can only be prepared for active opportunities"}
                onClick={() => proposal.mutate({ opportunity_id: o.id, project_id: bestProject, generate: true, language }, { onSuccess: (p) => navigate(Routes.proposals.detail(p.id)) })}
              >
                {!proposal.isPending && <FileText />} {proposal.isPending ? "Generating draft…" : "Generate proposal"}
              </Button>
            </>
          )}
        </div>
      </SectionCard>
    </div>
  );
};
