import { useState, type FC } from "react";
import { CalendarClock, Plus, Trash2 } from "lucide-react";
import { SectionCard } from "@/components/ui/section-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import { formatDate, daysUntil } from "@/lib/format";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";
import { useOrganizationStore } from "@/stores/organization";
import { hasOrgRole } from "@/features/organizations/interfaces/organizations.interfaces";
import { TaskPriorityFormOptions, TaskStatusFormOptions } from "@/config/constants/dropdowns/jobs/task-form.options";
import { useDeleteTask, useGetTasks, useUpdateTask } from "@/features/collaboration/hooks/use-collaboration";
import type { Task, TaskStatus } from "@/features/collaboration/interfaces/collaboration.interfaces";
import { AssigneeAvatar } from "@/pages/opportunities/components/assignee-picker";
import { TaskFormDialog } from "./task-form-dialog";

const PRIORITY_TONE: Record<string, string> = { LOW: "text-muted-foreground", MEDIUM: "text-body", HIGH: "text-warning", URGENT: "text-danger" };

/** Tasks linked to this opportunity with inline status changes. */
export const OpportunityTasks: FC<{ opportunityId: string; canEdit: boolean }> = ({ opportunityId, canEdit }) => {
  const { data, isPending } = useGetTasks({ opportunity_id: opportunityId, limit: 100, order_by: "due_date" });
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const userId = useAuthStore((s) => s.user_uuid);
  const isAdmin = hasOrgRole(useOrganizationStore((s) => s.role), "ADMIN");
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Task | null>(null);
  const tasks = data?.data ?? [];

  return (
    <SectionCard
      title="Tasks"
      description={tasks.length ? `${tasks.filter((t) => t.status === "DONE").length} of ${tasks.length} done` : undefined}
      actions={
        canEdit && (
          <Button type="button" size="sm" variant="outline" onClick={() => setCreating(true)}>
            <Plus /> New task
          </Button>
        )
      }
    >
      {isPending ? (
        <div className="space-y-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : !tasks.length ? (
        <p className="text-[13px] text-muted-foreground">No tasks yet. Break the bid preparation into owned, dated tasks.</p>
      ) : (
        <ul className="divide-y divide-border">
          {tasks.map((t) => {
            const days = daysUntil(t.due_date);
            const overdue = days !== null && days < 0 && t.status !== "DONE" && t.status !== "CANCELLED";
            const canDelete = canEdit && (t.created_by_id === userId || isAdmin);
            return (
              <li key={t.id} className="flex flex-col gap-2 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className={cn("text-[13px] font-medium", t.status === "DONE" && "text-muted-foreground line-through")}>{t.title}</p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-caption text-muted-foreground">
                    <span className={cn("font-medium", PRIORITY_TONE[t.priority])}>{getDropdownOptionLabel(TaskPriorityFormOptions, t.priority)} priority</span>
                    {t.due_date && (
                      <span className={cn("inline-flex items-center gap-1 tabular-nums", overdue && "text-danger")}>
                        <CalendarClock className="size-3" aria-hidden />
                        {formatDate(t.due_date)}
                        {overdue && " · overdue"}
                      </span>
                    )}
                    {t.owner ? (
                      <span className="inline-flex items-center gap-1">
                        <AssigneeAvatar user={t.owner} className="size-4 text-[8px]" />
                        {t.owner.full_name ?? t.owner.email}
                      </span>
                    ) : (
                      <span>Unassigned</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Select value={t.status} onValueChange={(status) => updateTask.mutate({ id: t.id, status: status as TaskStatus })} disabled={!canEdit}>
                    <SelectTrigger className="h-8 w-[140px] text-xs" aria-label={`Status of ${t.title}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TaskStatusFormOptions.map((o) => (
                        <SelectItem key={o.id} value={o.id}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {canDelete && (
                    <Button type="button" variant="ghost" size="icon" className="size-8 text-muted-foreground" onClick={() => setDeleting(t)} aria-label={`Delete task ${t.title}`}>
                      <Trash2 className="size-3.5" />
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <TaskFormDialog open={creating} onClose={() => setCreating(false)} opportunityId={opportunityId} />
      <ConfirmationDialog
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete this task?"
        description={deleting ? `“${deleting.title}” will be permanently removed.` : ""}
        confirmText="Delete"
        variant="destructive"
        isLoading={deleteTask.isPending}
        onConfirm={() => deleting && deleteTask.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
      />
    </SectionCard>
  );
};
