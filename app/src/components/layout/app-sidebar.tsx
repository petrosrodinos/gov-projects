import { Link, useLocation } from "react-router-dom";
import { ChevronRight, FolderKanban, Landmark, Plus } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { NavGroup } from "@/components/layout/nav-group";
import { NavUser } from "@/components/layout/nav-user";
import { accountNav, adminNav, workNav, workspaceNav } from "./data/sidebar-data";
import { RoleTypes } from "@/features/user/interfaces/user.interface";
import { useAuthStore } from "@/stores/auth";
import { useGetProjects } from "@/features/projects/hooks/use-projects";
import { Routes } from "@/routes/routes";
import { environments } from "@/config/environments";

/** Project sub-navigation (spec §49: Overview, Opportunities, Consultations, Saved Searches, Analytics, Alerts). */
const PROJECT_TABS = [
  { tab: "overview", label: "Overview" },
  { tab: "opportunities", label: "Opportunities" },
  { tab: "consultations", label: "Consultations" },
  { tab: "saved-searches", label: "Saved Searches" },
  { tab: "analytics", label: "Analytics" },
  { tab: "alerts", label: "Alerts" },
];

function ProjectsNav() {
  const { data: projects } = useGetProjects({ status: "ACTIVE" });
  const location = useLocation();
  const { setOpenMobile } = useSidebar();
  const active = location.pathname.startsWith(Routes.projects.root);

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Projects</SidebarGroupLabel>
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton asChild isActive={location.pathname === Routes.projects.root} tooltip="All projects">
            <Link to={Routes.projects.root} onClick={() => setOpenMobile(false)}>
              <FolderKanban />
              <span>All projects</span>
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
        {(projects ?? []).slice(0, 8).map((p) => {
          const isCurrent = location.pathname.startsWith(Routes.projects.detail(p.id));
          return (
            <Collapsible key={p.id} asChild defaultOpen={isCurrent} className="group/collapsible">
              <SidebarMenuItem>
                <CollapsibleTrigger asChild>
                  <SidebarMenuButton tooltip={p.name} isActive={isCurrent}>
                    <span className="size-2 shrink-0 rounded-full" style={{ background: p.color ?? "var(--primary)" }} aria-hidden />
                    <span className="truncate">{p.name}</span>
                    <ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                  </SidebarMenuButton>
                </CollapsibleTrigger>
                {p.stats.new_matches > 0 && <SidebarMenuBadge className="mr-6 rounded-full bg-primary-soft px-1.5 text-[11px] text-primary">{p.stats.new_matches}</SidebarMenuBadge>}
                <CollapsibleContent>
                  <SidebarMenuSub>
                    {PROJECT_TABS.map((t) => (
                      <SidebarMenuSubItem key={t.tab}>
                        <SidebarMenuSubButton asChild isActive={isCurrent && (new URLSearchParams(location.search).get("tab") ?? "overview") === t.tab}>
                          <Link to={Routes.projects.tab(p.id, t.tab)} onClick={() => setOpenMobile(false)}>
                            {t.label}
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    ))}
                  </SidebarMenuSub>
                </CollapsibleContent>
              </SidebarMenuItem>
            </Collapsible>
          );
        })}
        <SidebarMenuItem>
          <SidebarMenuButton asChild tooltip="New project" isActive={active && location.pathname === Routes.projects.new}>
            <Link to={Routes.projects.new} onClick={() => setOpenMobile(false)} className="text-muted-foreground">
              <Plus />
              <span>New project</span>
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarGroup>
  );
}

export function AppSidebar(props: React.ComponentProps<typeof Sidebar>) {
  const role = useAuthStore((s) => s.role);
  const isAdmin = role === RoleTypes.ADMIN || role === RoleTypes.SUPER_ADMIN;

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader className="h-14 justify-center border-b border-sidebar-border">
        <Link to={Routes.dashboard} className="flex items-center gap-2 px-1.5" aria-label={environments.APP_NAME}>
          <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Landmark className="size-4" />
          </span>
          <span className="truncate text-[15px] font-semibold text-foreground group-data-[collapsible=icon]:hidden">{environments.APP_NAME}</span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <NavGroup {...workspaceNav} />
        <ProjectsNav />
        <NavGroup {...workNav} />
        <NavGroup {...accountNav} />
        {isAdmin && <NavGroup {...adminNav} />}
      </SidebarContent>
      <SidebarFooter>
        <NavUser />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
