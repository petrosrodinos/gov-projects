import {
  LayoutDashboard,
  FolderKanban,
  Target,
  MessagesSquare,
  Gavel,
  History,
  BarChart3,
  Sparkles,
  FileText,
  ListChecks,
  Building2,
  Settings,
  Bookmark,
  Bell,
  Activity,
  Database,
  RefreshCw,
  AlertTriangle,
  Cpu,
  Users,
  Layers,
  HeartPulse,
  BookOpen,
  Landmark,
} from "lucide-react";
import { type NavGroup } from "../types";
import { Routes } from "@/routes/routes";
import { RoleTypes } from "@/features/user/interfaces/user.interface";

/** Main navigation (spec §49). Projects are expanded dynamically in AppSidebar. */
export const workspaceNav: NavGroup = {
  title: "Workspace",
  items: [
    { title: "Dashboard", url: Routes.dashboard, icon: LayoutDashboard },
    { title: "Projects", url: Routes.projects.root, icon: FolderKanban },
    { title: "Opportunities", url: Routes.opportunities.root, icon: Target },
    { title: "Consultations", url: Routes.consultations.root, icon: MessagesSquare },
    { title: "Competitions", url: Routes.competitions.root, icon: Gavel },
    { title: "Historical Intelligence", url: Routes.historical, icon: History },
    { title: "Market Analytics", url: Routes.analytics, icon: BarChart3 },
    { title: "Authorities & Suppliers", url: Routes.directory, icon: Landmark },
  ],
};

export const workNav: NavGroup = {
  title: "Work",
  items: [
    { title: "AI Assistant", url: Routes.assistant, icon: Sparkles },
    { title: "Proposals", url: Routes.proposals.root, icon: FileText },
    { title: "Tasks", url: Routes.tasks, icon: ListChecks },
    { title: "Saved Searches", url: Routes.savedSearches, icon: Bookmark },
    { title: "Notifications", url: Routes.notifications, icon: Bell },
  ],
};

export const accountNav: NavGroup = {
  title: "Account",
  items: [
    { title: "Organization", url: Routes.organization.root, icon: Building2 },
    { title: "Settings", url: Routes.settings.root, icon: Settings },
    { title: "How it works", url: Routes.howItWorks, icon: BookOpen },
  ],
};

export const adminNav: NavGroup = {
  title: "Platform admin",
  access: [RoleTypes.ADMIN, RoleTypes.SUPER_ADMIN],
  items: [
    { title: "Overview", url: Routes.admin.overview, icon: Activity },
    { title: "Sources", url: Routes.admin.sources, icon: Database },
    { title: "Sync jobs", url: Routes.admin.syncJobs, icon: RefreshCw },
    { title: "Errors", url: Routes.admin.errors, icon: AlertTriangle },
    { title: "AI usage", url: Routes.admin.aiUsage, icon: Cpu },
    { title: "Organizations", url: Routes.admin.organizations, icon: Building2 },
    { title: "Users", url: Routes.admin.users, icon: Users },
    { title: "Queues", url: Routes.admin.queues, icon: Layers },
    { title: "System health", url: Routes.admin.health, icon: HeartPulse },
  ],
};
