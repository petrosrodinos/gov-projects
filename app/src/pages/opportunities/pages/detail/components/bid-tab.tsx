import { useState, type FC } from "react";
import { Gavel, RefreshCw, Sparkles } from "lucide-react";
import { AiList, AiPanel } from "@/components/ui/ai-panel";
import { DecisionBadge } from "@/components/ui/decision-badge";
import { ScorePill } from "@/components/ui/score-pill";
import { ExplainWhy, FactorBreakdown } from "@/components/ui/explain-why";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionCard } from "@/components/ui/section-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/format";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { BidContextLabelOptions } from "@/config/constants/dropdowns/procurement/opportunity-detail.options";
import { OpportunityMutationKeys, useCreateBidAnalysis, useGetBidAnalyses, useIsOpportunityMutating } from "@/features/opportunities/hooks/use-opportunities";
import { useGetProjects } from "@/features/projects/hooks/use-projects";
import type { BidAnalysis, BidFactor, OpportunityDetail } from "@/features/opportunities/interfaces/opportunities.interfaces";
import { useCanEdit } from "@/pages/opportunities/hooks/use-can-edit";
import { AiSkeleton } from "./ai-summary-panel";
import { BidDecisionForm } from "./bid-decision-form";

const AUTO = "auto";

const factorsOf = (a: BidAnalysis): { items: BidFactor[]; context: Record<string, number | null> } =>
  Array.isArray(a.factors) ? { items: a.factors, context: {} } : { items: a.factors?.items ?? [], context: a.factors?.context ?? {} };

const BidAnalysisPanel: FC<{ a: BidAnalysis; projectName?: string }> = ({ a, projectName }) => {
  const { items, context } = factorsOf(a);
  const contextEntries = Object.entries(context).filter(([, v]) => v !== null && v !== undefined);
  return (
    <AiPanel title="AI bid / no-bid recommendation" model={a.model} generatedAt={a.generated_at}>
      <div className="flex flex-wrap items-center gap-4">
        <div className="space-y-1">
          <span className="text-caption text-muted-foreground">AI suggests</span>
          <div>
            <DecisionBadge decision={a.decision} className="text-xs" />
          </div>
        </div>
        <ScorePill score={a.score} label="Bid score" showBar className="w-28" />
        <div className="text-caption text-muted-foreground">
          {a.created_by && <>Requested by {a.created_by.full_name ?? a.created_by.email}</>}
          {projectName && <> · for project {projectName}</>}
        </div>
      </div>
      <p className="whitespace-pre-line leading-relaxed">{a.recommendation}</p>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-1.5">
          <h3 className="text-overline text-muted-foreground">Strengths</h3>
          <AiList items={a.strengths} tone="success" empty="None identified." />
        </div>
        <div className="space-y-1.5">
          <h3 className="text-overline text-muted-foreground">Risks</h3>
          <AiList items={a.risks} tone="warning" empty="None identified." />
        </div>
      </div>
      {items.length > 0 && (
        <ExplainWhy summary={`${items.length} factors`} defaultOpen>
          <FactorBreakdown factors={items.map((f) => ({ key: f.key, label: f.label, score: f.score, assessment: f.assessment }))} />
          {contextEntries.length > 0 && (
            <dl className="mt-3 grid gap-x-4 gap-y-1 border-t border-border pt-3 sm:grid-cols-2">
              {contextEntries.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">{getDropdownOptionLabel(BidContextLabelOptions, k)}</dt>
                  <dd className="font-code">{typeof v === "number" ? (Number.isInteger(v) ? v : v.toFixed(1)) : v}</dd>
                </div>
              ))}
            </dl>
          )}
        </ExplainWhy>
      )}
    </AiPanel>
  );
};

/** AI recommendation (teal) above, team decision form (neutral) below — clearly separated. */
export const BidTab: FC<{ opportunity: OpportunityDetail }> = ({ opportunity }) => {
  const canEdit = useCanEdit();
  const { data: analyses, isPending } = useGetBidAnalyses(opportunity.id);
  const { data: projects = [] } = useGetProjects();
  const create = useCreateBidAnalysis(opportunity.id);
  const running = useIsOpportunityMutating(OpportunityMutationKeys.bidAnalysis(opportunity.id));
  const [projectId, setProjectId] = useState<string>(opportunity.matches[0]?.project.id ?? AUTO);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const projectName = (id: string | null) => projects.find((p) => p.id === id)?.name ?? opportunity.matches.find((m) => m.project.id === id)?.project.name;

  const list = analyses ?? [];
  const current = list.find((x) => x.id === selectedId) ?? list[0];

  const controls = canEdit && opportunity.is_biddable && (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <Select value={projectId} onValueChange={setProjectId}>
        <SelectTrigger className="h-9 sm:w-[220px]" aria-label="Analyse for project">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={AUTO}>Best-matching project</SelectItem>
          {projects.map((p) => (
            <SelectItem key={p.id} value={p.id}>
              {p.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button type="button" variant="ai" loading={running} onClick={() => create.mutate(projectId === AUTO ? undefined : projectId, { onSuccess: () => setSelectedId(null) })}>
        {!running && (current ? <RefreshCw /> : <Sparkles />)} {running ? "Analyzing…" : current ? "Run again" : "Run bid analysis"}
      </Button>
    </div>
  );

  return (
    <div className="space-y-4">
      {!opportunity.is_biddable && (
        <p className="rounded-md border border-border bg-surface-soft px-3 py-2 text-[13px] text-muted-foreground">This procedure is not accepting offers, so new bid analyses are disabled. Earlier analyses remain available for reference.</p>
      )}

      {isPending ? (
        <Skeleton className="h-64 w-full rounded-lg" />
      ) : running && !current ? (
        <AiSkeleton />
      ) : current ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13px] text-muted-foreground">
              {current.id === list[0]?.id ? "Latest analysis" : "Earlier analysis"} · {formatDateTime(current.generated_at)}
            </p>
            {controls}
          </div>
          {running && <AiSkeleton />}
          <BidAnalysisPanel a={current} projectName={projectName(current.project_id)} />
        </div>
      ) : (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState
            icon={Gavel}
            title="No bid analysis yet"
            description="AI weighs requirements, your organization profile, historical competition and deadline into a Bid / Review / No-bid recommendation with an explained score."
            action={controls || undefined}
          />
        </div>
      )}

      {list.length > 1 && (
        <SectionCard title="Analysis history" flush>
          <Table>
            <TableHeader className="bg-surface-soft">
              <TableRow className="hover:bg-transparent">
                <TableHead>Generated</TableHead>
                <TableHead>AI suggestion</TableHead>
                <TableHead className="text-right">Score</TableHead>
                <TableHead>Requested by</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((x) => (
                <TableRow key={x.id} data-state={x.id === current?.id ? "selected" : undefined} className="cursor-pointer data-[state=selected]:bg-primary-soft" onClick={() => setSelectedId(x.id)}>
                  <TableCell className="whitespace-nowrap text-[13px] tabular-nums">
                    <button type="button" className="hover:underline focus-visible:underline focus-visible:outline-none" onClick={() => setSelectedId(x.id)}>
                      {formatDateTime(x.generated_at)}
                    </button>
                  </TableCell>
                  <TableCell>
                    <DecisionBadge decision={x.decision} />
                  </TableCell>
                  <TableCell className="text-right">
                    <ScorePill score={x.score} className="items-end" />
                  </TableCell>
                  <TableCell className="text-[13px]">{x.created_by?.full_name ?? x.created_by?.email ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </SectionCard>
      )}

      <BidDecisionForm opportunity={opportunity} canEdit={canEdit} />
    </div>
  );
};
