import { useState, type FC } from "react";
import { Link } from "react-router-dom";
import { FolderKanban, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetProjects } from "@/features/projects/hooks/use-projects";
import { hasOrgRole } from "@/features/organizations/interfaces/organizations.interfaces";
import { useOrganizationStore } from "@/stores/organization";
import { ProjectStatusFilterOptions } from "@/config/constants/dropdowns/projects/project-form.options";
import { Routes } from "@/routes/routes";
import { ProjectCard } from "./components/project-card";

const ProjectsPage: FC = () => {
  const role = useOrganizationStore((s) => s.role);
  const canEdit = hasOrgRole(role, "MEMBER");
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const { data: projects, isPending, isError, error, refetch } = useGetProjects(status === "all" ? undefined : { status });

  const term = search.trim().toLowerCase();
  const visible = (projects ?? []).filter((p) => !term || p.name.toLowerCase().includes(term) || p.description?.toLowerCase().includes(term));

  const newButton = canEdit && (
    <Button asChild>
      <Link to={Routes.projects.new}>
        <Plus /> New project
      </Link>
    </Button>
  );

  return (
    <PageContainer>
      <PageHeader title="Projects" description="Each project monitors procurement for one business goal and ranks matching opportunities." actions={newButton} />

      <div className="flex flex-col gap-2 rounded-lg border border-border bg-surface-soft p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search projects" className="bg-card pl-9" aria-label="Search projects" />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="bg-card sm:w-[180px]" aria-label="Filter by status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ProjectStatusFilterOptions.map((o) => (
              <SelectItem key={o.id} value={o.id}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isPending ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-56 w-full rounded-lg" />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState icon={FolderKanban} title="Could not load projects" description={error.message} action={<Button variant="outline" onClick={() => refetch()}>Try again</Button>} />
        </div>
      ) : !projects.length && status === "all" ? (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState
            icon={FolderKanban}
            title="Create your first project"
            description="Tell us what you are looking for — keywords, CPV categories, regions, budget — and we will find and rank matching opportunities for you."
            action={newButton || undefined}
          />
        </div>
      ) : !visible.length ? (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState icon={Search} title="No projects match your filters" description="Try another status or search term." action={<Button variant="outline" onClick={() => { setStatus("all"); setSearch(""); }}>Clear filters</Button>} />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((p) => (
            <ProjectCard key={p.id} project={p} />
          ))}
        </div>
      )}
    </PageContainer>
  );
};

export default ProjectsPage;
