import type { FC } from "react";
import { Link } from "react-router-dom";
import { NotificationRulesPanel } from "@/pages/settings/components/notification-rules-panel";
import { Routes } from "@/routes/routes";

export const AlertsTab: FC<{ projectId: string }> = ({ projectId }) => (
  <div className="space-y-3">
    <NotificationRulesPanel projectId={projectId} hideScope />
    <p className="text-[13px] text-muted-foreground">
      Organization-wide rules also apply to this project. Manage all your rules in{" "}
      <Link to={Routes.settings.notifications} className="font-medium text-primary hover:underline">
        notification preferences
      </Link>
      .
    </p>
  </div>
);
