import { useEffect, useMemo, type FC } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { FilterBuilder } from "@/components/ui/filter-builder";
import { AiBadge } from "@/components/ui/ai-panel";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import UnsavedChangesDialog from "@/components/ui/unsaved-changes-dialog";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import { useAddProjectFilter, useUpdateProjectFilter } from "@/features/projects/hooks/use-projects";
import type { ProjectFilter } from "@/features/projects/interfaces/projects.interfaces";
import { projectFilterSchema, type ProjectFilterFormValues } from "@/features/projects/validation-schemas/projects.schema";
import { EMPTY_FILTER, pruneFilter } from "@/features/projects/utils/project-filter.utils";
import { useFilterSources } from "../hooks/use-filter-sources";
import { collectCpvCodes } from "../utils/filter-summary";

interface FilterEditorDialogProps {
  open: boolean;
  onClose: () => void;
  projectId: string;
  /** Filter to edit; null creates a new one. */
  filter: ProjectFilter | null;
}

const valuesFor = (f: ProjectFilter | null): ProjectFilterFormValues => ({
  name: f?.name ?? "",
  definition: f?.definition ?? EMPTY_FILTER,
  semantic_criteria: f?.semantic_criteria ?? "",
  is_active: f?.is_active ?? true,
});

/** Edit a project filter with the advanced builder (dialog with unsaved-changes guard). */
export const FilterEditorDialog: FC<FilterEditorDialogProps> = ({ open, onClose, projectId, filter }) => {
  const addFilter = useAddProjectFilter();
  const updateFilter = useUpdateProjectFilter();
  const pending = addFilter.isPending || updateFilter.isPending;
  const form = useForm<ProjectFilterFormValues>({ resolver: zodResolver(projectFilterSchema), defaultValues: valuesFor(filter) });
  const definition = useWatch({ control: form.control, name: "definition" });
  const cpvCodes = useMemo(() => collectCpvCodes(definition), [definition]);
  const sources = useFilterSources(cpvCodes);

  useEffect(() => {
    if (open) form.reset(valuesFor(filter));
  }, [open, filter, form]);

  const close = () => {
    form.reset(valuesFor(filter));
    onClose();
  };
  const { requestClose, dialogProps } = useUnsavedChangesGuard({ isDirty: form.formState.isDirty, disabled: pending, onClose: close });

  const onSubmit = (v: ProjectFilterFormValues) => {
    const payload = { name: v.name.trim(), definition: pruneFilter(v.definition), semantic_criteria: v.semantic_criteria.trim(), is_active: v.is_active };
    if (filter) updateFilter.mutate({ projectId, filterId: filter.id, ...payload }, { onSuccess: onClose });
    else addFilter.mutate({ projectId, ...payload }, { onSuccess: onClose });
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => !o && requestClose()}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{filter ? "Edit criteria" : "Add criteria"}</DialogTitle>
            <DialogDescription>An opportunity matches the project when it satisfies any active criteria set. Saving re-runs matching in the background.</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5" noValidate>
              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Software services in Attica" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="is_active"
                  render={({ field }) => (
                    <FormItem className="flex h-9 flex-row items-center gap-2 space-y-0">
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                      <FormLabel className="font-normal">Active</FormLabel>
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="definition"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Conditions</FormLabel>
                    <FilterBuilder value={field.value} onChange={field.onChange} {...sources} />
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="semantic_criteria"
                render={({ field }) => (
                  <FormItem className="rounded-lg border border-ai-border bg-ai-soft/60 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <FormLabel>AI semantic criteria</FormLabel>
                      <AiBadge>Used by AI matching</AiBadge>
                    </div>
                    <FormControl>
                      <Textarea rows={3} className="bg-card" placeholder="Describe the ideal opportunity in plain language." {...field} />
                    </FormControl>
                    <FormDescription className="flex items-start gap-1.5 text-ai">
                      <Sparkles className="mt-0.5 size-3 shrink-0" aria-hidden />
                      The AI uses this description to score fit beyond exact keyword matches.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter className="gap-2">
                <Button type="button" variant="outline" onClick={requestClose} disabled={pending}>
                  Cancel
                </Button>
                <Button type="submit" loading={pending}>
                  {filter ? "Save criteria" : "Add criteria"}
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
