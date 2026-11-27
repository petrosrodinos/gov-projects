import type { FC } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import UnsavedChangesDialog from "@/components/ui/unsaved-changes-dialog";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import { useCreateProject } from "@/features/projects/hooks/use-projects";
import { Routes } from "@/routes/routes";
import { ProjectForm } from "../../components/project-form";
import { emptyProjectFormValues, formValuesToCreateDto } from "../../utils/project-form-values";

const ProjectNewPage: FC = () => {
  const navigate = useNavigate();
  const createProject = useCreateProject();
  const leave = () => navigate(Routes.projects.root);
  // Only invoked when the form is dirty, so the guard always asks for confirmation.
  const { requestClose, dialogProps } = useUnsavedChangesGuard({ isDirty: true, onClose: leave, disabled: createProject.isPending });

  return (
    <PageContainer>
      <Link to={Routes.projects.root} className="inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" aria-hidden /> Projects
      </Link>
      <PageHeader title="New project" description="Define what to monitor. Matching starts as soon as the project is created." />
      <ProjectForm
        mode="create"
        defaultValues={emptyProjectFormValues}
        submitting={createProject.isPending}
        onSubmit={(values) => createProject.mutate(formValuesToCreateDto(values), { onSuccess: (p) => navigate(Routes.projects.detail(p.id)) })}
        onCancel={(isDirty) => (isDirty ? requestClose() : leave())}
      />
      <UnsavedChangesDialog {...dialogProps} description="Your new project has not been created yet. If you leave now, everything you entered will be lost." discardText="Discard project" />
    </PageContainer>
  );
};

export default ProjectNewPage;
