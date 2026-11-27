import { useState, type FC } from "react";
import { BellOff, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Money } from "@/components/ui/data-unavailable";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import { useDeleteNotificationRule, useGetNotificationRules, useUpdateNotificationRule } from "@/features/notifications/hooks/use-notifications";
import type { NotificationRule } from "@/features/notifications/interfaces/notifications.interfaces";
import { NotificationChannelFormOptions, NotificationTypeFormOptions } from "@/config/constants/dropdowns/notifications/notification-form.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { cn } from "@/lib/utils";
import { NotificationRuleDialog } from "./notification-rule-dialog";

interface NotificationRulesPanelProps {
  /** Show only this project's rules and create rules locked to it. */
  projectId?: string;
  projects?: { id: string; name: string }[];
  /** Hide the per-rule project tag (when the whole list is one project). */
  hideScope?: boolean;
}

/** List + CRUD for the current user's notification rules. */
export const NotificationRulesPanel: FC<NotificationRulesPanelProps> = ({ projectId, projects, hideScope }) => {
  const { data: rules, isPending, isError, error, refetch } = useGetNotificationRules(projectId);
  const updateRule = useUpdateNotificationRule();
  const deleteRule = useDeleteNotificationRule();
  const [editing, setEditing] = useState<NotificationRule | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<NotificationRule | null>(null);

  const createButton = (
    <Button onClick={() => setCreating(true)}>
      <Plus /> New rule
    </Button>
  );

  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-card-title">Notification rules</h2>
          <p className="text-[13px] text-muted-foreground">Direct notifications (assignments, mentions, tasks) are always delivered.</p>
        </div>
        {createButton}
      </header>

      {isPending ? (
        <div className="space-y-3 p-5">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-md" />
          ))}
        </div>
      ) : isError ? (
        <EmptyState icon={BellOff} title="Could not load rules" description={error.message} action={<Button variant="outline" onClick={() => refetch()}>Try again</Button>} />
      ) : !rules.length ? (
        <EmptyState icon={BellOff} title="No notification rules yet" description="Create a rule to be alerted about new matches, approaching deadlines or new consultations." action={createButton} />
      ) : (
        <ul className="divide-y divide-border">
          {rules.map((rule) => (
            <li key={rule.id} className={cn("flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between", !rule.enabled && "opacity-70")}>
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{rule.name}</span>
                  {!hideScope && <span className="rounded-sm bg-surface-soft px-1.5 py-0.5 text-[11px] font-medium text-body">{rule.project?.name ?? "All projects"}</span>}
                  {!rule.enabled && <span className="text-[11px] font-medium uppercase text-muted-foreground">Disabled</span>}
                </div>
                <p className="text-[13px] text-body">{rule.events.map((e) => getDropdownOptionLabel(NotificationTypeFormOptions, e)).join(" · ")}</p>
                <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-caption text-muted-foreground">
                  <span>{rule.channels.map((c) => getDropdownOptionLabel(NotificationChannelFormOptions, c)).join(" + ")}</span>
                  {rule.min_score !== null && <span className="tabular-nums">Score ≥ {rule.min_score}</span>}
                  {rule.min_budget !== null && (
                    <span>
                      Budget ≥ <Money value={rule.min_budget} />
                    </span>
                  )}
                  {rule.deadline_within_days !== null && <span className="tabular-nums">Deadline within {rule.deadline_within_days} days</span>}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Switch checked={rule.enabled} onCheckedChange={(enabled) => updateRule.mutate({ id: rule.id, enabled })} aria-label={`${rule.enabled ? "Disable" : "Enable"} ${rule.name}`} className="mr-2" />
                <Button variant="ghost" size="icon" onClick={() => setEditing(rule)} aria-label={`Edit ${rule.name}`}>
                  <Pencil />
                </Button>
                <Button variant="ghost" size="icon" onClick={() => setDeleting(rule)} aria-label={`Delete ${rule.name}`} className="text-muted-foreground hover:text-danger">
                  <Trash2 />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <NotificationRuleDialog
        open={creating || !!editing}
        rule={editing}
        projectId={projectId}
        projects={projects}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
      />
      <ConfirmationDialog
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete notification rule?"
        description={`“${deleting?.name ?? ""}” will stop sending notifications. This cannot be undone.`}
        confirmText="Delete"
        variant="destructive"
        isLoading={deleteRule.isPending}
        onConfirm={() => deleting && deleteRule.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
      />
    </section>
  );
};
