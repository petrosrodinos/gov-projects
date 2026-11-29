import { useEffect, useMemo, type FC } from "react";
import { DatePicker } from "@/components/ui/date-picker";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import UnsavedChangesDialog from "@/components/ui/unsaved-changes-dialog";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import { useCreateTask, useUpdateTask } from "@/features/collaboration/hooks/use-collaboration";
import type { Task } from "@/features/collaboration/interfaces/collaboration.interfaces";
import { useGetMembers } from "@/features/organizations/hooks/use-organizations";
import { TaskPriorityFormOptions, TaskStatusFormOptions } from "@/config/constants/dropdowns/jobs/task-form.options";
import { Routes } from "@/routes/routes";
import { taskDialogSchema, type TaskDialogFormValues } from "../validation-schemas/task.schema";

const UNASSIGNED = "none";

interface TaskFormDialogProps {
  open: boolean;
  onClose: () => void;
  task: Task | null;
  /** Default owner for new tasks (current user). */
  defaultOwnerId?: string | null;
}

const valuesFor = (task: Task | null, defaultOwnerId?: string | null): TaskDialogFormValues => ({
  title: task?.title ?? "",
  description: task?.description ?? "",
  owner_id: task ? (task.owner_id ?? UNASSIGNED) : (defaultOwnerId ?? UNASSIGNED),
  due_date: task?.due_date ? task.due_date.slice(0, 10) : "",
  priority: task?.priority ?? "MEDIUM",
  status: task?.status ?? "TODO",
});

/** Create / edit a task. Opportunity links are made from the opportunity page; here they are shown read-only. */
export const TaskFormDialog: FC<TaskFormDialogProps> = ({ open, onClose, task, defaultOwnerId }) => {
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const pending = createTask.isPending || updateTask.isPending;
  const { data: members } = useGetMembers();
  const memberOptions = useMemo(() => (members ?? []).map((m) => ({ id: m.user_id, label: m.full_name ?? m.email })), [members]);

  const form = useForm<TaskDialogFormValues>({ resolver: zodResolver(taskDialogSchema), defaultValues: valuesFor(task, defaultOwnerId) });

  useEffect(() => {
    if (open) form.reset(valuesFor(task, defaultOwnerId));
  }, [open, task, defaultOwnerId, form]);

  const close = () => {
    form.reset(valuesFor(task, defaultOwnerId));
    onClose();
  };
  const { requestClose, dialogProps } = useUnsavedChangesGuard({ isDirty: form.formState.isDirty, disabled: pending, onClose: close });

  const onSubmit = (v: TaskDialogFormValues) => {
    const payload = {
      title: v.title.trim(),
      description: v.description?.trim() || undefined,
      owner_id: v.owner_id === UNASSIGNED ? null : v.owner_id,
      due_date: v.due_date || null,
      priority: v.priority,
      status: v.status,
    };
    if (task) updateTask.mutate({ id: task.id, ...payload, description: v.description?.trim() ?? "" }, { onSuccess: onClose });
    else createTask.mutate(payload, { onSuccess: onClose });
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => !o && requestClose()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{task ? "Edit task" : "New task"}</DialogTitle>
            <DialogDescription>Assign work to a teammate with a due date and priority.</DialogDescription>
          </DialogHeader>
          {task?.opportunity && (
            <Link to={Routes.opportunities.detail(task.opportunity.id)} className="flex items-center gap-2 rounded-md border border-border bg-surface-soft px-3 py-2 text-[13px] hover:bg-accent">
              <Target className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="line-clamp-1">{task.opportunity.title}</span>
            </Link>
          )}
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. Review technical specifications" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea rows={3} placeholder="Optional details" {...field} value={field.value ?? ""} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="owner_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Owner</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value={UNASSIGNED}>Unassigned</SelectItem>
                          {memberOptions.map((m) => (
                            <SelectItem key={m.id} value={m.id}>
                              {m.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="due_date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Due date</FormLabel>
                      <FormControl>
                        <DatePicker value={field.value} onChange={(v) => field.onChange(v ?? "")} label="Due date" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="priority"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Priority</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {TaskPriorityFormOptions.map((o) => (
                            <SelectItem key={o.id} value={o.id}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Status</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {TaskStatusFormOptions.map((o) => (
                            <SelectItem key={o.id} value={o.id}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <DialogFooter className="gap-2">
                <Button type="button" variant="outline" onClick={requestClose} disabled={pending}>
                  Cancel
                </Button>
                <Button type="submit" loading={pending}>
                  {task ? "Save task" : "Create task"}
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
