import type { FC } from "react";
import { RouteTabs } from "@/components/ui/route-tabs";
import { Routes } from "@/routes/routes";

/** Admin sub-navigation entries (navigation structure, not enum vocabulary). */
const ADMIN_TABS = [
  { to: Routes.admin.overview, label: "Overview" },
  { to: Routes.admin.sources, label: "Sources" },
  { to: Routes.admin.syncJobs, label: "Sync jobs" },
  { to: Routes.admin.backfill, label: "Backfill" },
  { to: Routes.admin.errors, label: "Errors" },
  { to: Routes.admin.queues, label: "Queues" },
  { to: Routes.admin.aiUsage, label: "AI usage" },
  { to: Routes.admin.organizations, label: "Organizations" },
  { to: Routes.admin.users, label: "Users" },
  { to: Routes.admin.health, label: "System health" },
] as const;

/** Tab row linking every platform-admin page; scrolls horizontally on narrow screens. */
export const AdminNav: FC = () => <RouteTabs items={ADMIN_TABS} ariaLabel="Platform administration" />;
