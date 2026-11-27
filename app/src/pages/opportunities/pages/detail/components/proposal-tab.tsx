import type { FC } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronRight, FilePlus2, FileText, Sparkles } from "lucide-react";
import { SectionCard } from "@/components/ui/section-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Routes } from "@/routes/routes";
import { formatRelative } from "@/lib/format";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { ProposalStatusFormOptions } from "@/config/constants/dropdowns/jobs/task-form.options";
import { useCreateProposalForOpportunity } from "@/features/opportunities/hooks/use-opportunities";
import type { OpportunityDetail } from "@/features/opportunities/interfaces/opportunities.interfaces";
import { useCanEdit } from "@/pages/opportunities/hooks/use-can-edit";

export const ProposalTab: FC<{ opportunity: OpportunityDetail }> = ({ opportunity }) => {
  const navigate = useNavigate();
  const canEdit = useCanEdit();
  const create = useCreateProposalForOpportunity();
  const projectId = opportunity.matches[0]?.project.id;
  const start = (generate: boolean) => create.mutate({ opportunity_id: opportunity.id, project_id: projectId, generate }, { onSuccess: (p) => navigate(Routes.proposals.detail(p.id)) });
  const generating = create.isPending && create.variables?.generate;
  const startingEmpty = create.isPending && !create.variables?.generate;

  const actions = canEdit && opportunity.is_biddable && (
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="ai" loading={generating} disabled={create.isPending} onClick={() => start(true)}>
        {!generating && <Sparkles />} {generating ? "Generating draft…" : "Generate AI proposal"}
      </Button>
      <Button type="button" variant="outline" loading={startingEmpty} disabled={create.isPending} onClick={() => start(false)}>
        {!startingEmpty && <FilePlus2 />} Start empty proposal
      </Button>
    </div>
  );

  return (
    <div className="space-y-4">
      {!opportunity.is_biddable && <p className="rounded-md border border-border bg-surface-soft px-3 py-2 text-[13px] text-muted-foreground">This procedure is not accepting offers, so new proposals cannot be started.</p>}
      {opportunity.proposals.length === 0 ? (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState icon={FileText} title="No proposals yet" description="Generate a structured AI draft from the requirements and your organization profile, or start from an empty outline. Every generated section must be reviewed." action={actions || undefined} />
        </div>
      ) : (
        <SectionCard title="Proposals" description="AI-generated sections remain drafts until a team member approves them." actions={actions}>
          <ul className="divide-y divide-border">
            {opportunity.proposals.map((p) => (
              <li key={p.id}>
                <Link to={Routes.proposals.detail(p.id)} className="flex items-center gap-3 py-3 hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none sm:px-2">
                  <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium">{p.title}</p>
                    <p className="text-caption text-muted-foreground">
                      {getDropdownOptionLabel(ProposalStatusFormOptions, p.status)} · version {p.current_version} · updated {formatRelative(p.updated_at)}
                    </p>
                  </div>
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
    </div>
  );
};
