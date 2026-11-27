import { useMemo, type FC } from "react";
import { Link } from "react-router-dom";
import { Bell, ChevronLeft } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { useGetProjects } from "@/features/projects/hooks/use-projects";
import { Routes } from "@/routes/routes";
import { NotificationRulesPanel } from "../../components/notification-rules-panel";

const SettingsNotificationsPage: FC = () => {
  const { data: projects } = useGetProjects();
  const projectOptions = useMemo(() => (projects ?? []).filter((p) => p.status !== "ARCHIVED").map((p) => ({ id: p.id, name: p.name })), [projects]);

  return (
    <PageContainer className="max-w-5xl">
      <Link to={Routes.settings.root} className="inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" aria-hidden /> Settings
      </Link>
      <PageHeader
        title="Notification preferences"
        description="Your personal alert rules across all projects in this organization, plus organization-wide rules."
        actions={
          <Button asChild variant="outline">
            <Link to={Routes.notifications}>
              <Bell /> Notifications center
            </Link>
          </Button>
        }
      />
      <NotificationRulesPanel projects={projectOptions} />
    </PageContainer>
  );
};

export default SettingsNotificationsPage;
