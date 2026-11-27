import type { FC } from "react";
import { NavLink } from "react-router-dom";
import { AlertTriangle, Building2, Database, HeartPulse, Layers, LayoutDashboard, RefreshCw, Sparkles, Users } from "lucide-react";
import { Routes } from "@/routes/routes";
import { cn } from "@/lib/utils";

/** Admin sub-navigation entries (navigation structure, not enum vocabulary). */
const ADMIN_TABS = [
  { to: Routes.admin.overview, label: "Overview", icon: LayoutDashboard },
  { to: Routes.admin.sources, label: "Sources", icon: Database },
  { to: Routes.admin.syncJobs, label: "Sync jobs", icon: RefreshCw },
  { to: Routes.admin.errors, label: "Errors", icon: AlertTriangle },
  { to: Routes.admin.queues, label: "Queues", icon: Layers },
  { to: Routes.admin.aiUsage, label: "AI usage", icon: Sparkles },
  { to: Routes.admin.organizations, label: "Organizations", icon: Building2 },
  { to: Routes.admin.users, label: "Users", icon: Users },
  { to: Routes.admin.health, label: "System health", icon: HeartPulse },
] as const;

/** Horizontal tab row linking every platform-admin page; scrolls horizontally on narrow screens. */
export const AdminNav: FC = () => (
  <nav aria-label="Platform administration" className="scrollbar-none -mx-4 overflow-x-auto px-4 md:-mx-6 md:px-6">
    <ul className="flex min-w-max items-center gap-1 border-b border-border">
      {ADMIN_TABS.map(({ to, label, icon: Icon }) => (
        <li key={to}>
          <NavLink
            to={to}
            className={({ isActive }) =>
              cn(
                "-mb-px inline-flex h-10 items-center gap-2 border-b-2 px-3 text-[13px] font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-t-md",
                isActive ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
              )
            }
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </NavLink>
        </li>
      ))}
    </ul>
  </nav>
);
