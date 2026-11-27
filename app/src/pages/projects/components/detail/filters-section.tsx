import { useMemo, useState, type FC } from "react";
import { Filter, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { AiBadge } from "@/components/ui/ai-panel";
import { EmptyState } from "@/components/ui/empty-state";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import { useDeleteProjectFilter, useUpdateProjectFilter } from "@/features/projects/hooks/use-projects";
import type { ProjectDetail, ProjectFilter } from "@/features/projects/interfaces/projects.interfaces";
import { useCpvLabels } from "@/features/reference/hooks/use-reference";
import { formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CriteriaSummary } from "../criteria-summary";
import { FilterEditorDialog } from "../filter-editor-dialog";
import { collectCpvCodes } from "../../utils/filter-summary";

/** Project criteria (filters): readable chips, toggle active, edit in builder, add/delete. */
export const FiltersSection: FC<{ project: ProjectDetail; canEdit: boolean }> = ({ project, canEdit }) => {
  const updateFilter = useUpdateProjectFilter();
  const deleteFilter = useDeleteProjectFilter();
  const [editing, setEditing] = useState<ProjectFilter | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<ProjectFilter | null>(null);
  const cpvCodes = useMemo(() => Array.from(new Set(project.filters.flatMap((f) => collectCpvCodes(f.definition)))), [project.filters]);
  const { data: cpvLabels } = useCpvLabels(cpvCodes);

  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-card-title">Criteria</h2>
          <p className="text-[13px] text-muted-foreground">An opportunity matches when it satisfies any active criteria set.</p>
        </div>
        {canEdit && (
          <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
            <Plus /> Add criteria
          </Button>
        )}
      </header>
      {!project.filters.length ? (
        <EmptyState icon={Filter} title="No criteria yet" description="Without criteria the project cannot match opportunities." action={canEdit ? <Button onClick={() => setAdding(true)}>Add criteria</Button> : undefined} />
      ) : (
        <ul className="divide-y divide-border">
          {project.filters.map((f) => (
            <li key={f.id} className={cn("space-y-3 px-5 py-4", !f.is_active && "opacity-70")}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium">{f.name}</p>
                  <p className="text-caption text-muted-foreground">
                    {f.is_active ? "Active" : "Inactive"} · version {f.version} · updated {formatRelative(f.updated_at)}
                  </p>
                </div>
                {canEdit && (
                  <div className="flex items-center gap-1">
                    <Switch checked={f.is_active} onCheckedChange={(is_active) => updateFilter.mutate({ projectId: project.id, filterId: f.id, is_active })} aria-label={`${f.is_active ? "Deactivate" : "Activate"} ${f.name}`} className="mr-2" />
                    <Button variant="ghost" size="icon" onClick={() => setEditing(f)} aria-label={`Edit ${f.name}`}>
                      <Pencil />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => setDeleting(f)} aria-label={`Delete ${f.name}`} className="text-muted-foreground hover:text-danger">
                      <Trash2 />
                    </Button>
                  </div>
                )}
              </div>
              <CriteriaSummary definition={f.definition} cpvLabels={cpvLabels} />
              {f.semantic_criteria && (
                <div className="rounded-md border border-ai-border bg-ai-soft/60 p-3">
                  <AiBadge className="mb-1">AI semantic criteria</AiBadge>
                  <p className="whitespace-pre-line text-[13px]">{f.semantic_criteria}</p>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <FilterEditorDialog
        open={adding || !!editing}
        filter={editing}
        projectId={project.id}
        onClose={() => {
          setAdding(false);
          setEditing(null);
        }}
      />
      <ConfirmationDialog
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete criteria?"
        description={`“${deleting?.name ?? ""}” will no longer be used for matching. Existing matches are kept until the next re-match.`}
        confirmText="Delete"
        variant="destructive"
        isLoading={deleteFilter.isPending}
        onConfirm={() => deleting && deleteFilter.mutate({ projectId: project.id, filterId: deleting.id }, { onSuccess: () => setDeleting(null) })}
      />
    </section>
  );
};
