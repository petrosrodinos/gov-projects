import { useEffect, type FC } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { MultiSelect } from "@/components/ui/multi-select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import UnsavedChangesDialog from "@/components/ui/unsaved-changes-dialog";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import { useCreateNotificationRule, useUpdateNotificationRule } from "@/features/notifications/hooks/use-notifications";
import type { NotificationRule } from "@/features/notifications/interfaces/notifications.interfaces";
import { NotificationChannelFormOptions, NotificationRuleEventOptions } from "@/config/constants/dropdowns/notifications/notification-form.options";
import { ORG_WIDE, notificationRuleSchema, type NotificationRuleFormValues } from "../validation-schemas/notification-rule.schema";

interface NotificationRuleDialogProps {
  open: boolean;
  onClose: () => void;
  /** Rule to edit; null/undefined creates a new rule. */
  rule?: NotificationRule | null;
  /** Locks the rule to this project (project Alerts tab). */
  projectId?: string;
  /** Projects offered in the scope select when not locked. */
  projects?: { id: string; name: string }[];
}

const toNumber = (raw: string) => (raw === "" ? undefined : Number(raw));

const valuesFor = (rule: NotificationRule | null | undefined, projectId?: string): NotificationRuleFormValues => ({
  name: rule?.name ?? "",
  project_id: rule ? (rule.project_id ?? ORG_WIDE) : (projectId ?? ORG_WIDE),
  events: rule?.events ?? ["NEW_MATCH", "HIGH_SCORE_MATCH", "DEADLINE_APPROACHING"],
  channels: (rule?.channels as NotificationRuleFormValues["channels"]) ?? ["IN_APP"],
  min_score: rule ? (rule.min_score ?? undefined) : 60,
  min_budget: rule?.min_budget ?? undefined,
  deadline_within_days: rule ? (rule.deadline_within_days ?? undefined) : 7,
  enabled: rule?.enabled ?? true,
});

/** Create/edit a notification rule (shared by Settings › Notifications and the project Alerts tab). */
export const NotificationRuleDialog: FC<NotificationRuleDialogProps> = ({ open, onClose, rule, projectId, projects = [] }) => {
  const isEdit = !!rule;
  const createRule = useCreateNotificationRule();
  const updateRule = useUpdateNotificationRule();
  const pending = createRule.isPending || updateRule.isPending;

  const form = useForm<NotificationRuleFormValues>({ resolver: zodResolver(notificationRuleSchema), defaultValues: valuesFor(rule, projectId) });

  useEffect(() => {
    if (open) form.reset(valuesFor(rule, projectId));
  }, [open, rule, projectId, form]);

  const close = () => {
    form.reset(valuesFor(rule, projectId));
    onClose();
  };
  const { requestClose, dialogProps } = useUnsavedChangesGuard({ isDirty: form.formState.isDirty, disabled: pending, onClose: close });

  const onSubmit = (v: NotificationRuleFormValues) => {
    const base = { name: v.name.trim(), events: v.events, channels: v.channels, enabled: v.enabled };
    if (rule) {
      updateRule.mutate({ id: rule.id, ...base, min_score: v.min_score ?? null, min_budget: v.min_budget ?? null, deadline_within_days: v.deadline_within_days ?? null }, { onSuccess: onClose });
    } else {
      createRule.mutate({ ...base, project_id: v.project_id === ORG_WIDE ? undefined : v.project_id, min_score: v.min_score, min_budget: v.min_budget, deadline_within_days: v.deadline_within_days }, { onSuccess: onClose });
    }
  };

  const projectLocked = isEdit || !!projectId;
  const scopeLabel = (id: string) => (id === ORG_WIDE ? "All projects (organization-wide)" : (projects.find((p) => p.id === id)?.name ?? rule?.project?.name ?? "This project"));

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => !o && requestClose()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{isEdit ? "Edit notification rule" : "New notification rule"}</DialogTitle>
            <DialogDescription>Choose which events notify you and through which channels. Rules are personal — teammates keep their own.</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5" noValidate>
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Rule name</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. High-value IT tenders" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="project_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Applies to</FormLabel>
                    {projectLocked ? (
                      <p className="flex h-9 items-center rounded-md border border-input bg-surface-soft px-3 text-sm">{scopeLabel(field.value)}</p>
                    ) : (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value={ORG_WIDE}>All projects (organization-wide)</SelectItem>
                          {projects.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="events"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Events</FormLabel>
                    <MultiSelect options={NotificationRuleEventOptions} value={field.value} onChange={field.onChange} placeholder="Choose events" className="w-full" searchable={false} aria-label="Events" />
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="channels"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Channels</FormLabel>
                    <div className="flex flex-wrap gap-4">
                      {NotificationChannelFormOptions.map((o) => {
                        const value = o.id as "IN_APP" | "EMAIL";
                        const id = `rule-channel-${o.id}`;
                        return (
                          <label key={o.id} htmlFor={id} className="flex items-center gap-2 text-sm">
                            <Checkbox id={id} checked={field.value.includes(value)} onCheckedChange={(c) => field.onChange(c ? [...field.value, value] : field.value.filter((x) => x !== value))} />
                            {o.label}
                          </label>
                        );
                      })}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid gap-4 sm:grid-cols-3">
                <FormField
                  control={form.control}
                  name="min_score"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Min. score</FormLabel>
                      <FormControl>
                        <Input type="number" inputMode="numeric" min={0} max={100} placeholder="Any" value={field.value ?? ""} onChange={(e) => field.onChange(toNumber(e.target.value))} onBlur={field.onBlur} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="min_budget"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Min. budget (€)</FormLabel>
                      <FormControl>
                        <Input type="number" inputMode="numeric" min={0} placeholder="Any" value={field.value ?? ""} onChange={(e) => field.onChange(toNumber(e.target.value))} onBlur={field.onBlur} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="deadline_within_days"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Deadline (days)</FormLabel>
                      <FormControl>
                        <Input type="number" inputMode="numeric" min={1} max={90} placeholder="—" value={field.value ?? ""} onChange={(e) => field.onChange(toNumber(e.target.value))} onBlur={field.onBlur} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <p className="-mt-2 text-caption text-muted-foreground">Leave thresholds empty to be notified regardless of score or budget. The deadline window applies to “Deadline approaching”.</p>
              <FormField
                control={form.control}
                name="enabled"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between gap-4 space-y-0 rounded-md border border-border px-3 py-2.5">
                    <div>
                      <FormLabel>Enabled</FormLabel>
                      <FormDescription>Disabled rules are kept but send nothing.</FormDescription>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <DialogFooter className="gap-2">
                <Button type="button" variant="outline" onClick={requestClose} disabled={pending}>
                  Cancel
                </Button>
                <Button type="submit" loading={pending}>
                  {isEdit ? "Save rule" : "Create rule"}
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
