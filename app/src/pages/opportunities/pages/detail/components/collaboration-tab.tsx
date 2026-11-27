import type { FC } from "react";
import type { OpportunityDetail } from "@/features/opportunities/interfaces/opportunities.interfaces";
import { useCanEdit } from "@/pages/opportunities/hooks/use-can-edit";
import { CommentsThread } from "./comments-thread";
import { OpportunityTasks } from "./opportunity-tasks";
import { ActivityFeed } from "./activity-feed";

export const CollaborationTab: FC<{ opportunity: OpportunityDetail }> = ({ opportunity }) => {
  const canEdit = useCanEdit();
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]">
      <div className="min-w-0 space-y-4">
        <CommentsThread opportunityId={opportunity.id} canEdit={canEdit} />
      </div>
      <div className="min-w-0 space-y-4">
        <OpportunityTasks opportunityId={opportunity.id} canEdit={canEdit} />
        <ActivityFeed opportunityId={opportunity.id} />
      </div>
    </div>
  );
};
