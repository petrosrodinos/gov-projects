import type { FC } from "react";
import { NavLink } from "react-router-dom";
import { Building2, Gauge, History, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { Routes } from "@/routes/routes";

const LINKS = [
  { to: Routes.organization.root, label: "Profile", icon: Building2, end: true },
  { to: Routes.organization.members, label: "Members", icon: Users, end: false },
  { to: Routes.organization.aiUsage, label: "AI usage", icon: Gauge, end: false },
  { to: Routes.organization.audit, label: "Audit log", icon: History, end: false },
];

/** Organization section sub-navigation. */
export const OrganizationNav: FC = () => (
  <nav aria-label="Organization" className="scrollbar-none -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
    <ul className="flex w-max gap-1 border-b border-border">
      {LINKS.map((l) => (
        <li key={l.to}>
          <NavLink
            to={l.to}
            end={l.end}
            className={({ isActive }) => cn("-mb-px inline-flex items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium transition-colors", isActive ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground")}
          >
            <l.icon className="size-4" aria-hidden />
            {l.label}
          </NavLink>
        </li>
      ))}
    </ul>
  </nav>
);
