import { useEffect, type FC } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AiQuotaMeter } from "@/components/ui/ai-quota-meter";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import UnsavedChangesDialog from "@/components/ui/unsaved-changes-dialog";
import { useGetAdminOrganizationAiUsage, useUpdateAiLimits } from "@/features/ai-usage/hooks/use-ai-usage";
import type { AdminOrganization } from "@/features/admin/interfaces/admin.interfaces";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import { formatUsd } from "@/lib/format";
import { aiLimitsSchema, type AiLimitsFormValues } from "../validation-schemas/ai-limits.schema";

const toValues = (org: AdminOrganization | null): AiLimitsFormValues => ({
  budget: org?.ai_monthly_budget === null || org?.ai_monthly_budget === undefined ? "" : String(org.ai_monthly_budget),
  call_limit: org?.ai_monthly_call_limit === null || org?.ai_monthly_call_limit === undefined ? "" : String(org.ai_monthly_call_limit),
});

interface AiLimitsDialogProps {
  organization: AdminOrganization | null;
  onClose: () => void;
}

/** Platform admins set an organization's monthly AI budget (USD) and billable-call cap. */
export const AiLimitsDialog: FC<AiLimitsDialogProps> = ({ organization, onClose }) => {
  const open = !!organization;
  const usage = useGetAdminOrganizationAiUsage(organization?.id ?? null, 30);
  const updateLimits = useUpdateAiLimits();
  const form = useForm<AiLimitsFormValues>({ resolver: zodResolver(aiLimitsSchema), defaultValues: toValues(organization) });

  useEffect(() => {
    if (organization) form.reset(toValues(organization));
  }, [organization, form]);

  const { requestClose, dialogProps } = useUnsavedChangesGuard({ isDirty: form.formState.isDirty, disabled: updateLimits.isPending, onClose });

  const submit = (v: AiLimitsFormValues) => {
    if (!organization) return;
    updateLimits.mutate(
      { organizationId: organization.id, data: { ai_monthly_budget: v.budget === "" ? null : Number(v.budget), ai_monthly_call_limit: v.call_limit === "" ? null : Number(v.call_limit) } },
      { onSuccess: onClose },
    );
  };

  const quota = usage.data?.quota;
  const avgCost = quota && quota.calls > 0 ? quota.cost / quota.calls : null;

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => !o && requestClose()}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>AI limits</DialogTitle>
            <DialogDescription>
              {organization?.name}. Limits apply per calendar month (UTC). When one is reached, new AI requests are rejected until the next month; cached results stay available. Owners and admins are notified at 80% and 100%.
            </DialogDescription>
          </DialogHeader>

          <AiQuotaMeter quota={quota} loading={usage.isPending} className="p-4" />
          {usage.isError && <p className="text-[13px] text-danger">{usage.error.message}</p>}

          <Form {...form}>
            <form onSubmit={form.handleSubmit(submit)} className="space-y-4" noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="budget"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Monthly budget (USD)</FormLabel>
                      <FormControl>
                        <Input inputMode="decimal" placeholder="Unlimited" autoComplete="off" {...field} />
                      </FormControl>
                      <FormDescription>Leave empty for no spend limit.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="call_limit"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Monthly billable calls</FormLabel>
                      <FormControl>
                        <Input inputMode="numeric" placeholder="Unlimited" autoComplete="off" {...field} />
                      </FormControl>
                      <FormDescription>{avgCost !== null ? `This month averages ${formatUsd(avgCost)} per call.` : "Cached and blocked calls don't count."}</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <DialogFooter className="gap-2">
                <Button type="button" variant="outline" onClick={requestClose} disabled={updateLimits.isPending}>
                  Cancel
                </Button>
                <Button type="submit" loading={updateLimits.isPending} disabled={!form.formState.isDirty}>
                  Save limits
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
      <UnsavedChangesDialog {...dialogProps} />
    </>
  );
};
