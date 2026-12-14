import type { FC } from "react";
import { RouteTabs } from "@/components/ui/route-tabs";
import { Routes } from "@/routes/routes";

const LINKS = [
  { to: Routes.organization.root, label: "Profile" },
  { to: Routes.organization.members, label: "Members" },
  { to: Routes.organization.aiUsage, label: "AI usage" },
  { to: Routes.organization.aiAssistants, label: "AI assistants" },
  { to: Routes.organization.audit, label: "Audit log" },
];

/** Organization section sub-navigation. */
export const OrganizationNav: FC = () => <RouteTabs items={LINKS} ariaLabel="Organization" />;
