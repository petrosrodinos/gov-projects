import { useEffect, type FC } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Users } from "lucide-react";
import { SectionCard } from "@/components/ui/section-card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { DecisionBadge } from "@/components/ui/decision-badge";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BidDecisionFormOptions } from "@/config/constants/dropdowns/procurement/workflow-form.options";
import { useRecordBidDecision } from "@/features/opportunities/hooks/use-opportunities";
import { bidDecisionSchema, type BidDecisionFormValues } from "@/features/opportunities/validation-schemas/opportunities.schema";
import type { OpportunityDetail } from "@/features/opportunities/interfaces/opportunities.interfaces";

const TONE: Record<string, string> = {
  BID: "data-[checked=true]:border-success data-[checked=true]:bg-success/10 data-[checked=true]:text-success",
  REVIEW: "data-[checked=true]:border-warning data-[checked=true]:bg-warning/10 data-[checked=true]:text-warning",
  NO_BID: "data-[checked=true]:border-danger data-[checked=true]:bg-danger/10 data-[checked=true]:text-danger",
};

/** The team's own decision — deliberately separate from (and never pre-filled by) the AI recommendation. */
export const BidDecisionForm: FC<{ opportunity: OpportunityDetail; canEdit: boolean }> = ({ opportunity, canEdit }) => {
  const decide = useRecordBidDecision();
  const t = opportunity.tracking;
  const form = useForm<BidDecisionFormValues>({ resolver: zodResolver(bidDecisionSchema), defaultValues: { decision: t?.bid_decision ?? undefined, note: t?.decision_note ?? "" } });

  useEffect(() => {
    form.reset({ decision: t?.bid_decision ?? undefined, note: t?.decision_note ?? "" });
  }, [t?.bid_decision, t?.decision_note, form]);

  return (
    <SectionCard
      title={
        <span className="inline-flex items-center gap-2">
          <Users className="size-4 text-muted-foreground" aria-hidden /> Team decision
        </span>
      }
      description="Recorded in the audit log and moves the workflow (Bid → Bid, No bid → No bid, Review → Qualified)."
    >
      {t?.bid_decision && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-md border border-border bg-surface-soft p-3 text-[13px]">
          <span className="text-muted-foreground">Current decision</span>
          <DecisionBadge decision={t.bid_decision} />
          {t.decided_at && <span className="text-caption text-muted-foreground">{formatDateTime(t.decided_at)}</span>}
          {t.decision_note && <p className="basis-full whitespace-pre-line">{t.decision_note}</p>}
        </div>
      )}
      {canEdit ? (
        <Form {...form}>
          <form onSubmit={form.handleSubmit((v) => decide.mutate({ id: opportunity.id, decision: v.decision, note: v.note?.trim() || undefined }))} className="space-y-4">
            <FormField
              control={form.control}
              name="decision"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Decision</FormLabel>
                  <FormControl>
                    <div role="radiogroup" aria-label="Team bid decision" className="grid grid-cols-3 gap-2">
                      {BidDecisionFormOptions.map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          role="radio"
                          aria-checked={field.value === o.id}
                          data-checked={field.value === o.id}
                          onClick={() => field.onChange(o.id)}
                          className={cn("h-10 rounded-md border border-input bg-card text-sm font-medium transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", TONE[o.id])}
                        >
                          {o.label}
                        </button>
                      ))}
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="note"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Rationale (optional)</FormLabel>
                  <FormControl>
                    <Textarea rows={3} placeholder="Why the team decided this — visible to the organization" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" loading={decide.isPending} disabled={!form.formState.isDirty}>
              Record decision
            </Button>
          </form>
        </Form>
      ) : (
        !t?.bid_decision && <p className="text-[13px] text-muted-foreground">No team decision yet. Viewers cannot record decisions.</p>
      )}
    </SectionCard>
  );
};
