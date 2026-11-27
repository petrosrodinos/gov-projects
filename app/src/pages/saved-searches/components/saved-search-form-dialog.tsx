import { useEffect, useMemo, type FC } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FilterChip } from "@/components/ui/filter-chip";
import UnsavedChangesDialog from "@/components/ui/unsaved-changes-dialog";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import { SavedSearchScopeFormOptions, ScheduleFrequencyFormOptions, SearchVisibilityFormOptions } from "@/config/constants/dropdowns/notifications/notification-form.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { useGetProjects } from "@/features/projects/hooks/use-projects";
import { useCreateSavedSearch, useUpdateSavedSearch } from "@/features/saved-searches/hooks/use-saved-searches";
import { savedSearchSchema, type SavedSearchFormValues } from "@/features/saved-searches/validation-schemas/saved-search.schema";
import type { SavedSearch, SavedSearchScope } from "@/features/saved-searches/interfaces/saved-searches.interfaces";
import { summarizeSavedQuery } from "../utils/saved-search-query";

type Mode = { type: "create"; scope: SavedSearchScope; query: Record<string, unknown>; defaultProjectId?: string; defaultName?: string } | { type: "edit"; search: SavedSearch };

interface SavedSearchFormDialogProps {
  open: boolean;
  onClose: () => void;
  mode: Mode | null;
}

const NONE = "none";

/** Create ("Save as search") or edit a saved search: name, project, schedule, notify, visibility. */
export const SavedSearchFormDialog: FC<SavedSearchFormDialogProps> = ({ open, onClose, mode }) => {
  const create = useCreateSavedSearch();
  const update = useUpdateSavedSearch();
  const pending = create.isPending || update.isPending;
  const { data: projects } = useGetProjects();

  const defaults = useMemo<SavedSearchFormValues>(() => {
    if (mode?.type === "edit") {
      const s = mode.search;
      return { name: s.name, description: s.description ?? "", project_id: s.project_id ?? NONE, schedule: s.schedule, notify: s.notify, visibility: s.visibility };
    }
    return { name: mode?.type === "create" ? (mode.defaultName ?? "") : "", description: "", project_id: mode?.type === "create" ? (mode.defaultProjectId ?? NONE) : NONE, schedule: "NONE", notify: false, visibility: "PRIVATE" };
  }, [mode]);

  const form = useForm<SavedSearchFormValues>({ resolver: zodResolver(savedSearchSchema), defaultValues: defaults });
  // Reset only when the dialog opens (mode objects may be recreated on every parent render).
  useEffect(() => {
    if (open) form.reset(defaults);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const close = () => {
    form.reset(defaults);
    onClose();
  };
  const { requestClose, dialogProps } = useUnsavedChangesGuard({ isDirty: form.formState.isDirty, disabled: pending, onClose: close });

  const scope = mode?.type === "edit" ? mode.search.scope : mode?.scope;
  const query = mode?.type === "edit" ? mode.search.query : mode?.query;
  const projectNames = Object.fromEntries((projects ?? []).map((p) => [p.id, p.name]));
  const summary = scope && query ? summarizeSavedQuery(scope, query, projectNames) : [];
  const schedule = form.watch("schedule");

  const onSubmit = (values: SavedSearchFormValues) => {
    const payload = {
      name: values.name.trim(),
      description: values.description?.trim() || undefined,
      project_id: values.project_id === NONE ? undefined : values.project_id,
      schedule: values.schedule,
      notify: values.schedule === "NONE" ? false : values.notify,
      visibility: values.visibility,
    };
    if (mode?.type === "edit") update.mutate({ id: mode.search.id, ...payload }, { onSuccess: close });
    else if (mode?.type === "create") create.mutate({ ...payload, scope: mode.scope, query: mode.query }, { onSuccess: close });
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => (o ? undefined : requestClose())}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{mode?.type === "edit" ? "Edit saved search" : "Save as search"}</DialogTitle>
            <DialogDescription>
              {scope ? getDropdownOptionLabel(SavedSearchScopeFormOptions, scope) : ""} · run it any time, on a schedule, and share it with your team.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-md border border-border bg-surface-soft p-3">
            <p className="mb-2 text-caption text-muted-foreground">Criteria</p>
            {summary.length ? (
              <div className="flex flex-wrap gap-1.5">
                {summary.map((s) => (
                  <FilterChip key={s} label={s} />
                ))}
              </div>
            ) : (
              <p className="text-[13px] text-muted-foreground">No filters — matches everything in this scope.</p>
            )}
          </div>

          <Form {...form}>
            <form id="saved-search-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. IT projects under €100k in Crete" autoFocus {...field} />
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
                    <FormLabel>Description (optional)</FormLabel>
                    <FormControl>
                      <Textarea rows={2} {...field} />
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
                    <FormLabel>Project</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value={NONE}>No project</SelectItem>
                        {(projects ?? []).map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="schedule"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Schedule</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {ScheduleFrequencyFormOptions.map((o) => (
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
                  name="visibility"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Visible to</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {SearchVisibilityFormOptions.map((o) => (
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
              <FormField
                control={form.control}
                name="notify"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between gap-3 rounded-md border border-border p-3">
                    <div className="space-y-0.5">
                      <FormLabel>Notify me about new results</FormLabel>
                      <FormDescription>{schedule === "NONE" ? "Choose a daily or weekly schedule to enable notifications." : "In-app and email when a scheduled run finds new records."}</FormDescription>
                    </div>
                    <FormControl>
                      <Switch checked={schedule !== "NONE" && field.value} onCheckedChange={field.onChange} disabled={schedule === "NONE"} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </form>
          </Form>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={requestClose} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" form="saved-search-form" loading={pending}>
              {mode?.type === "edit" ? "Save changes" : "Save search"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <UnsavedChangesDialog {...dialogProps} />
    </>
  );
};
