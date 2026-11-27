import { useMemo, type FC } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Bell, ChevronLeft, FolderKanban, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import UnsavedChangesDialog from "@/components/ui/unsaved-changes-dialog";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import { useAddProjectFilter, useGetProject, useUpdateProject, useUpdateProjectFilter } from "@/features/projects/hooks/use-projects";
import { pruneFilter } from "@/features/projects/utils/project-filter.utils";
import type { ProjectWizardFormValues } from "@/features/projects/validation-schemas/projects.schema";
import { hasOrgRole } from "@/features/organizations/interfaces/organizations.interfaces";
import { useOrganizationStore } from "@/stores/organization";
import { Routes } from "@/routes/routes";
import { ProjectForm } from "../../components/project-form";
import { PRIMARY_FILTER_NAME, getPrimaryFilter, projectToFormValues } from "../../utils/project-form-values";

const ProjectEditPage: FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const role = useOrganizationStore((s) => s.role);
  const canEdit = hasOrgRole(role, "MEMBER");
  const { data: project, isPending, isError, error } = useGetProject(id);
  const updateProject = useUpdateProject();
  const updateFilter = useUpdateProjectFilter();
  const addFilter = useAddProjectFilter();
  const saving = updateProject.isPending || updateFilter.isPending || addFilter.isPending;

  const defaults = useMemo(() => (project ? projectToFormValues(project) : null), [project]);
  const back = () => navigate(Routes.projects.detail(id!));
  const { requestClose, dialogProps } = useUnsavedChangesGuard({ isDirty: true, onClose: back, disabled: saving });

  const save = async (v: ProjectWizardFormValues, dirty: { basics: boolean; filter: boolean }) => {
    if (!project) return;
    try {
      if (dirty.basics) {
        await updateProject.mutateAsync({ id: project.id, name: v.name.trim(), description: v.description.trim(), goals: v.goals.trim(), color: v.color, status: v.status, stages: v.stages });
      }
      if (dirty.filter) {
        const primary = getPrimaryFilter(project);
        const payload = { definition: pruneFilter(v.definition), semantic_criteria: v.semantic_criteria.trim() };
        if (primary) await updateFilter.mutateAsync({ projectId: project.id, filterId: primary.id, ...payload });
        else await addFilter.mutateAsync({ projectId: project.id, name: PRIMARY_FILTER_NAME, is_active: true, ...payload });
      }
      back();
    } catch {
      // Errors are surfaced by the mutation hooks' toasts; stay on the page so nothing is lost.
    }
  };

  const backLink = (
    <Link to={id ? Routes.projects.detail(id) : Routes.projects.root} className="inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground">
      <ChevronLeft className="size-4" aria-hidden /> {project?.name ?? "Project"}
    </Link>
  );

  if (isPending) {
    return (
      <PageContainer>
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
          <Skeleton className="h-56 w-full rounded-lg" />
          <Skeleton className="h-[480px] w-full rounded-lg" />
        </div>
      </PageContainer>
    );
  }

  if (isError || !project || !defaults) {
    return (
      <PageContainer>
        {backLink}
        <div className="rounded-lg border border-border bg-card">
          <EmptyState icon={FolderKanban} title="Project not found" description={error?.message ?? "It may have been deleted."} action={<Button asChild variant="outline"><Link to={Routes.projects.root}>Back to projects</Link></Button>} />
        </div>
      </PageContainer>
    );
  }

  if (!canEdit) {
    return (
      <PageContainer>
        {backLink}
        <div className="rounded-lg border border-border bg-card">
          <EmptyState icon={Lock} title="Read-only access" description="Viewers cannot edit projects. Ask an admin to upgrade your role." />
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      {backLink}
      <PageHeader title={`Edit ${project.name}`} documentTitle="Edit project" description="Changes to the criteria trigger re-matching in the background." />
      <ProjectForm
        mode="edit"
        defaultValues={defaults}
        submitting={saving}
        onSubmit={(v, dirty) => void save(v, dirty)}
        onCancel={(isDirty) => (isDirty ? requestClose() : back())}
        aside={
          <div className="rounded-md border border-border bg-surface-soft p-3 text-[13px] text-muted-foreground">
            <Bell className="mb-1.5 size-4" aria-hidden />
            Notification settings live in the project's{" "}
            <Link to={Routes.projects.tab(project.id, "alerts")} className="font-medium text-primary hover:underline">
              Alerts tab
            </Link>
            .
          </div>
        }
      />
      <UnsavedChangesDialog {...dialogProps} />
    </PageContainer>
  );
};

export default ProjectEditPage;
