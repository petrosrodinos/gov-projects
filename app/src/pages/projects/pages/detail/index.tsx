import { useState, type FC } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ChevronLeft, FolderKanban, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { DetailSkeleton } from "@/components/ui/table-skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import { useDeleteProject, useGetProject, useRematchProject } from "@/features/projects/hooks/use-projects";
import { hasOrgRole } from "@/features/organizations/interfaces/organizations.interfaces";
import { useOrganizationStore } from "@/stores/organization";
import { ProjectTabOptions } from "@/config/constants/dropdowns/projects/project-form.options";
import { Routes } from "@/routes/routes";
import { ProjectStatusPill } from "../../components/project-card";
import { OverviewTab } from "../../components/detail/overview-tab";
import { OpportunitiesTab } from "../../components/detail/opportunities-tab";
import { ConsultationsTab } from "../../components/detail/consultations-tab";
import { SavedSearchesTab } from "../../components/detail/saved-searches-tab";
import { AnalyticsTab } from "../../components/detail/analytics-tab";
import { AlertsTab } from "../../components/detail/alerts-tab";

type TabId = (typeof ProjectTabOptions)[number]["id"];
const isTab = (t: string | null): t is TabId => !!t && ProjectTabOptions.some((o) => o.id === t);

const ProjectDetailPage: FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get("tab");
  const tab: TabId = isTab(requested) ? requested : "overview";

  const role = useOrganizationStore((s) => s.role);
  const canEdit = hasOrgRole(role, "MEMBER");
  const { data: project, isPending, isError, error, refetch } = useGetProject(id);
  const rematch = useRematchProject();
  const deleteProject = useDeleteProject();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const setTab = (t: string) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (t === "overview") next.delete("tab");
        else next.set("tab", t);
        return next;
      },
      { replace: true },
    );

  const backLink = (
    <Link to={Routes.projects.root} className="inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground">
      <ChevronLeft className="size-4" aria-hidden /> Projects
    </Link>
  );

  if (isPending) {
    return (
      <PageContainer>
        <DetailSkeleton />
      </PageContainer>
    );
  }

  if (isError || !project) {
    return (
      <PageContainer>
        {backLink}
        <div className="rounded-lg border border-border bg-card">
          <EmptyState icon={FolderKanban} title="Project unavailable" description={error?.message ?? "It may have been deleted or you no longer have access."} action={<Button variant="outline" onClick={() => refetch()}>Try again</Button>} />
        </div>
      </PageContainer>
    );
  }

  const onRematch = () => rematch.mutate(project.id);

  return (
    <PageContainer>
      {backLink}
      <PageHeader
        documentTitle={project.name}
        title={
          <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="size-3.5 shrink-0 rounded-full bg-muted" style={project.color ? { backgroundColor: project.color } : undefined} aria-hidden />
            <span className="break-words">{project.name}</span>
            <ProjectStatusPill status={project.status} />
          </span>
        }
        description={project.description ? <span className="line-clamp-2">{project.description}</span> : undefined}
        actions={
          canEdit && (
            <>
              <Button asChild variant="outline">
                <Link to={Routes.projects.edit(project.id)}>
                  <Pencil /> Edit
                </Link>
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="More project actions">
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={onRematch}>Re-run matching</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setConfirmDelete(true)} className="text-danger focus:text-danger">
                    <Trash2 className="size-4" /> Delete project
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )
        }
      />

      <Tabs value={tab} onValueChange={setTab} className="space-y-4">
        <div className="scrollbar-none -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
          <TabsList className="w-max">
            {ProjectTabOptions.map((t) => (
              <TabsTrigger key={t.id} value={t.id}>
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <TabsContent value="overview" className="mt-0">
          <OverviewTab project={project} canEdit={canEdit} onRematch={onRematch} rematching={rematch.isPending} />
        </TabsContent>
        <TabsContent value="opportunities" className="mt-0">
          <OpportunitiesTab projectId={project.id} canEdit={canEdit} onRematch={onRematch} rematching={rematch.isPending} />
        </TabsContent>
        <TabsContent value="consultations" className="mt-0">
          <ConsultationsTab projectId={project.id} />
        </TabsContent>
        <TabsContent value="saved-searches" className="mt-0">
          <SavedSearchesTab project={project} canEdit={canEdit} />
        </TabsContent>
        <TabsContent value="analytics" className="mt-0">
          <AnalyticsTab projectId={project.id} />
        </TabsContent>
        <TabsContent value="alerts" className="mt-0">
          <AlertsTab projectId={project.id} />
        </TabsContent>
      </Tabs>

      <ConfirmationDialog
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`Delete ${project.name}?`}
        description="All matches, criteria, alerts and linked saved searches of this project will be removed. Tracked opportunities stay in your organization. This cannot be undone."
        confirmText="Delete project"
        variant="destructive"
        isLoading={deleteProject.isPending}
        onConfirm={() =>
          deleteProject.mutate(project.id, {
            onSuccess: () => {
              setConfirmDelete(false);
              navigate(Routes.projects.root);
            },
          })
        }
      />
    </PageContainer>
  );
};

export default ProjectDetailPage;
