import { useState, type FC } from "react";
import { Calculator, RefreshCw, Sparkles } from "lucide-react";
import { SectionCard } from "@/components/ui/section-card";
import { AiPanel } from "@/components/ui/ai-panel";
import { AiLanguagePicker } from "@/components/ui/ai-language-picker";
import { useAiLanguage } from "@/hooks/use-ai-language";
import { getLanguageLabel } from "@/config/constants/dropdowns/users/language.options";
import { ExplainWhy } from "@/components/ui/explain-why";
import { KpiCard } from "@/components/ui/kpi-card";
import { DataUnavailable, Money } from "@/components/ui/data-unavailable";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime, formatMoney, formatPercent } from "@/lib/format";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { cn } from "@/lib/utils";
import { ComparableCpvLevelOptions, PriceMethodOptions } from "@/config/constants/dropdowns/procurement/opportunity-detail.options";
import { OpportunityMutationKeys, useCreatePriceAnalysis, useGetPriceAnalyses, useIsOpportunityMutating } from "@/features/opportunities/hooks/use-opportunities";
import type { OpportunityDetail, PriceAnalysis } from "@/features/opportunities/interfaces/opportunities.interfaces";
import { useCanEdit } from "@/pages/opportunities/hooks/use-can-edit";
import { PriceStrip } from "./price-strip";
import { PriceOverrideForm } from "./price-override-form";
import { ComparablesTable } from "./comparables-table";

const PricingSkeleton: FC = () => (
  <div className="space-y-4" aria-label="Loading pricing">
    <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
      {Array.from({ length: 5 }).map((_, i) => (
        <Skeleton key={i} className="h-20 rounded-lg" />
      ))}
    </div>
    <Skeleton className="h-40 w-full rounded-lg" />
    <Skeleton className="h-64 w-full rounded-lg" />
  </div>
);

const Reasoning: FC<{ a: PriceAnalysis }> = ({ a }) => {
  const c = a.criteria;
  const why = (
    <ExplainWhy summary={`Based on ${a.comparable_count} comparable contracts`}>
      <ul className="space-y-1">
        <li>
          <span className="font-medium">Selection: </span>
          {getDropdownOptionLabel(ComparableCpvLevelOptions, c.cpv_level)}, {c.months > 0 ? `last ${c.months} months` : "all time"}
          {c.value_band && `, value between ${formatMoney(c.value_band[0], true)} and ${formatMoney(c.value_band[1], true)}`}
        </li>
        <li>
          <span className="font-medium">Sources: </span>
          {c.sources?.join(", ") || "Historical contracts and awards"}
        </li>
        {c.method && (
          <li>
            <span className="font-medium">Method: </span>
            {getDropdownOptionLabel(PriceMethodOptions, c.method)} — {PriceMethodOptions.find((m) => m.id === c.method)?.description}
          </li>
        )}
        {a.award_to_budget_ratio !== null && (
          <li>
            <span className="font-medium">Typical award / budget: </span>
            {formatPercent(a.award_to_budget_ratio)}
            {c.ratio_p25 != null && c.ratio_p75 != null && ` (interquartile ${formatPercent(c.ratio_p25)}–${formatPercent(c.ratio_p75)})`}
          </li>
        )}
        <li className="text-muted-foreground">The comparable records are listed below.</li>
      </ul>
    </ExplainWhy>
  );
  const text = <p className="whitespace-pre-line text-[13px] leading-relaxed">{a.reasoning}</p>;
  return a.generated_by_ai ? (
    <AiPanel title="AI price reasoning" model={a.model ? `${a.model} · ${getLanguageLabel(a.language)}` : getLanguageLabel(a.language)} generatedAt={a.generated_at}>
      {text}
      {why}
    </AiPanel>
  ) : (
    <SectionCard title="Statistical reasoning" description="Computed from comparable contracts without AI">
      <div className="space-y-3">
        {text}
        {why}
      </div>
    </SectionCard>
  );
};

/** Pricing workspace (spec §55): KPIs, strip chart, recommendation + confidence, override, comparables, history. */
export const PricingTab: FC<{ opportunity: OpportunityDetail }> = ({ opportunity }) => {
  const canEdit = useCanEdit();
  const { data: analyses, isPending } = useGetPriceAnalyses(opportunity.id);
  const create = useCreatePriceAnalysis(opportunity.id);
  const running = useIsOpportunityMutating(OpportunityMutationKeys.priceAnalysis(opportunity.id));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Prices are language-independent; the picker sets the language of the reasoning written by the next run.
  const [language, setLanguage] = useAiLanguage();

  if (isPending) return <PricingSkeleton />;
  const list = analyses ?? [];
  const a = list.find((x) => x.id === selectedId) ?? list[0];

  const runButton = canEdit && (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <AiLanguagePicker value={language} onChange={setLanguage} disabled={running} label="Price reasoning language" />
      <Button type="button" variant="ai" loading={running} onClick={() => create.mutate(language, { onSuccess: () => setSelectedId(null) })}>
        {!running && (a ? <RefreshCw /> : <Sparkles />)} {running ? "Analyzing…" : a ? "Run new analysis" : "Recommend price"}
      </Button>
    </div>
  );

  if (!a) {
    if (running) return <PricingSkeleton />;
    return (
      <div className="rounded-lg border border-border bg-card">
        <EmptyState
          icon={Calculator}
          title="No price analysis yet"
          description="Compute a recommended bid range from comparable historical contracts. The recommendation is statistical guidance, never a prediction of the winning price."
          action={runButton || <p className="text-[13px] text-muted-foreground">Viewers cannot run price analyses.</p>}
        />
      </div>
    );
  }

  const isLatest = a.id === list[0]?.id;
  const hasOverride = a.override_price !== null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] text-muted-foreground">
          {isLatest ? "Latest analysis" : "Earlier analysis"} · {formatDateTime(a.generated_at)}
          {!isLatest && (
            <Button type="button" variant="link" size="sm" className="h-auto px-1.5" onClick={() => setSelectedId(null)}>
              Show latest
            </Button>
          )}
        </p>
        {runButton}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <KpiCard label="Budget" value={<Money value={a.estimated_budget} compact />} caption="excl. VAT" />
        <KpiCard label="Average" value={<Money value={a.average} compact />} />
        <KpiCard label="Median" value={<Money value={a.median} compact />} />
        <KpiCard label="P25" value={<Money value={a.p25} compact />} />
        <KpiCard label="P75" value={<Money value={a.p75} compact />} className="col-span-2 md:col-span-1" />
      </div>

      <SectionCard title="Recommendation" description="Statistical guidance only — not a prediction of the winning price. Offers above the budget are normally rejected.">
        {a.recommended_price === null ? (
          <div className="space-y-2">
            <DataUnavailable reason={`Only ${a.comparable_count} comparable contract(s) were found — at least 3 are needed.`} className="text-sm" />
            <p className="text-[13px] text-muted-foreground">Data unavailable — insufficient comparable data. No price is recommended without enough historical evidence.</p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-[1fr_1fr]">
            <div className="space-y-3">
              <div className={cn("rounded-lg border p-4", hasOverride ? "border-border bg-surface-soft" : "border-ai-border bg-ai-soft")}>
                <p className="text-overline text-ai">AI recommended bid</p>
                <p className={cn("text-kpi mt-1", hasOverride ? "text-muted-foreground line-through decoration-1" : "text-foreground")}>
                  <Money value={a.recommended_price} />
                </p>
                <p className="mt-1 text-caption text-muted-foreground tabular-nums">
                  Range {formatMoney(a.range_low) ?? "n/a"} – {formatMoney(a.range_high) ?? "n/a"}
                </p>
              </div>
              {hasOverride && (
                <div className="rounded-lg border border-warning/40 bg-warning-soft p-4">
                  <p className="text-overline text-warning">Your price (overrides AI)</p>
                  <p className="text-kpi mt-1 text-foreground">
                    <Money value={a.override_price} />
                  </p>
                  {a.recommended_price && a.override_price && (
                    <p className="mt-1 text-caption text-muted-foreground tabular-nums">
                      {a.override_price >= a.recommended_price ? "+" : ""}
                      {formatPercent((a.override_price - a.recommended_price) / a.recommended_price, 1)} vs AI recommendation
                    </p>
                  )}
                  {a.override_reason && <p className="mt-1 text-[13px]">{a.override_reason}</p>}
                </div>
              )}
              <div>
                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-muted-foreground">Confidence</span>
                  <span className="font-code">{a.confidence !== null ? `${a.confidence}%` : "n/a"}</span>
                </div>
                {a.confidence !== null && (
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={a.confidence} aria-valuemin={0} aria-valuemax={100} aria-label="Confidence">
                    <div className="h-full rounded-full bg-ai" style={{ width: `${a.confidence}%` }} />
                  </div>
                )}
                {a.criteria.method && <p className="mt-1 text-caption text-muted-foreground">Method: {getDropdownOptionLabel(PriceMethodOptions, a.criteria.method)}</p>}
              </div>
            </div>
            <div className="min-w-0">
              <PriceOverrideForm analysis={a} canEdit={canEdit} />
            </div>
          </div>
        )}
        {a.comparables.length > 0 && (
          <div className="mt-5 border-t border-border pt-4">
            <PriceStrip values={a.comparables.map((c) => c.value)} budget={a.estimated_budget} low={a.range_low} high={a.range_high} recommended={a.recommended_price} override={a.override_price} />
          </div>
        )}
      </SectionCard>

      <Reasoning a={a} />

      {a.comparables.length > 0 && (
        <SectionCard title="Comparable records" description={`${a.comparables.length} records used for this analysis`} flush>
          <ComparablesTable rows={a.comparables.map((c) => ({ ...c, suppliers: c.suppliers.map((name) => ({ name })) }))} />
        </SectionCard>
      )}

      {list.length > 1 && (
        <SectionCard title="Analysis history" flush>
          <Table>
            <TableHeader className="bg-surface-soft">
              <TableRow className="hover:bg-transparent">
                <TableHead>Generated</TableHead>
                <TableHead className="text-right">Recommended</TableHead>
                <TableHead className="text-right">Your price</TableHead>
                <TableHead className="text-right">Confidence</TableHead>
                <TableHead className="text-right">Comparables</TableHead>
                <TableHead>Language</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((x) => (
                <TableRow key={x.id} data-state={x.id === a.id ? "selected" : undefined} className="cursor-pointer data-[state=selected]:bg-primary-soft" onClick={() => setSelectedId(x.id)}>
                  <TableCell className="whitespace-nowrap text-[13px] tabular-nums">
                    <button type="button" className="text-left hover:underline focus-visible:underline focus-visible:outline-none" onClick={() => setSelectedId(x.id)} aria-current={x.id === a.id ? "true" : undefined}>
                      {formatDateTime(x.generated_at)}
                    </button>
                  </TableCell>
                  <TableCell className="text-right text-[13px]">
                    <Money value={x.recommended_price} />
                  </TableCell>
                  <TableCell className="text-right text-[13px]">{x.override_price !== null ? <Money value={x.override_price} /> : <span className="text-muted-foreground">Not set</span>}</TableCell>
                  <TableCell className="text-right font-code">{x.confidence !== null ? `${x.confidence}%` : "n/a"}</TableCell>
                  <TableCell className="text-right text-[13px] tabular-nums">{x.comparable_count}</TableCell>
                  <TableCell className="text-[13px] text-muted-foreground">{getLanguageLabel(x.language)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </SectionCard>
      )}
    </div>
  );
};
