import { useEffect, useState, type FC } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import { formatDateTime, formatMoney } from "@/lib/format";
import { useOverridePrice } from "@/features/opportunities/hooks/use-opportunities";
import { priceOverrideSchema, type PriceOverrideFormValues } from "@/features/opportunities/validation-schemas/opportunities.schema";
import type { PriceAnalysis } from "@/features/opportunities/interfaces/opportunities.interfaces";

/** Editable "Your price" that visibly overrides the AI value (audited server-side). */
export const PriceOverrideForm: FC<{ analysis: PriceAnalysis; canEdit: boolean }> = ({ analysis, canEdit }) => {
  const override = useOverridePrice();
  const [confirmClear, setConfirmClear] = useState(false);
  const defaults = { price: analysis.override_price?.toString() ?? "", reason: analysis.override_reason ?? "" };
  const form = useForm<PriceOverrideFormValues>({ resolver: zodResolver(priceOverrideSchema), defaultValues: defaults });

  useEffect(() => {
    form.reset({ price: analysis.override_price?.toString() ?? "", reason: analysis.override_reason ?? "" });
  }, [analysis.id, analysis.override_price, analysis.override_reason, form]);

  const price = Number(form.watch("price"));
  const aboveBudget = analysis.estimated_budget !== null && Number.isFinite(price) && price > analysis.estimated_budget;

  if (!canEdit) {
    return analysis.override_price !== null ? (
      <p className="text-[13px]">
        Team price: <span className="font-semibold tabular-nums">{formatMoney(analysis.override_price)}</span>
        {analysis.override_reason && <span className="block text-caption text-muted-foreground">{analysis.override_reason}</span>}
      </p>
    ) : (
      <p className="text-[13px] text-muted-foreground">No team price set.</p>
    );
  }

  return (
    <>
      <Form {...form}>
        <form onSubmit={form.handleSubmit((v) => override.mutate({ analysisId: analysis.id, price: Number(v.price), reason: v.reason?.trim() || undefined }))} className="space-y-3">
          <FormField
            control={form.control}
            name="price"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Your price (€, excl. VAT)</FormLabel>
                <FormControl>
                  <Input type="number" inputMode="decimal" min={0} step="any" placeholder={analysis.recommended_price ? String(Math.round(analysis.recommended_price)) : "Enter amount"} className="tabular-nums" {...field} />
                </FormControl>
                {aboveBudget && <p className="text-caption text-warning">Above the estimated budget — offers above budget are normally rejected.</p>}
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="reason"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Reason (optional)</FormLabel>
                <FormControl>
                  <Textarea rows={2} placeholder="e.g. Includes 3-year support; lower margin to win a strategic client" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={override.isPending && override.variables?.price !== null} disabled={!form.formState.isDirty}>
              Save your price
            </Button>
            {analysis.override_price !== null && (
              <Button type="button" variant="ghost" onClick={() => setConfirmClear(true)}>
                Clear override
              </Button>
            )}
          </div>
          {analysis.overridden_at && <p className="text-caption text-muted-foreground">Last set {formatDateTime(analysis.overridden_at)}</p>}
        </form>
      </Form>
      <ConfirmationDialog
        isOpen={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Clear your price?"
        description="The AI recommendation will be shown as the working price again. The change is recorded in the activity log."
        confirmText="Clear override"
        variant="destructive"
        isLoading={override.isPending}
        onConfirm={() => override.mutate({ analysisId: analysis.id, price: null }, { onSuccess: () => setConfirmClear(false) })}
      />
    </>
  );
};
