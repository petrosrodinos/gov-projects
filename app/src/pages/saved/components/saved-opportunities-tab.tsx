import { useMemo, type FC } from "react";
import { Link } from "react-router-dom";
import { Bookmark } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Routes } from "@/routes/routes";
import { OpportunityCard } from "@/pages/opportunities/components/opportunity-card";
import { OpportunityTable } from "@/pages/opportunities/components/opportunity-table";
import { useGetOpportunities } from "@/features/opportunities/hooks/use-opportunities";
import { useCpvLabels } from "@/features/reference/hooks/use-reference";
import { useSavedPaging } from "../hooks";
import { SavedResults } from "./saved-results";

export const SavedOpportunitiesTab: FC = () => {
  const { page, limit, setPage, setLimit } = useSavedPaging();
  const query = useMemo(() => ({ saved: true, page, limit }), [page, limit]);
  const { data, isPending, isError, error, refetch } = useGetOpportunities(query);
  const items = useMemo(() => data?.data ?? [], [data]);
  const { data: cpvLabels } = useCpvLabels(useMemo(() => Array.from(new Set(items.flatMap((i) => i.cpv_codes.slice(0, 2)))), [items]));

  return (
    <SavedResults
      noun="opportunities"
      data={data}
      isPending={isPending}
      isError={isError}
      errorMessage={error?.message}
      onRetry={() => refetch()}
      empty={{
        icon: Bookmark,
        title: "No saved opportunities yet",
        description: "Use “Save” on an opportunity to keep it here for quick access.",
        action: (
          <Button asChild>
            <Link to={Routes.opportunities.root}>Browse opportunities</Link>
          </Button>
        ),
      }}
      onPageChange={setPage}
      onLimitChange={setLimit}
    >
      <div className="hidden md:block">
        <OpportunityTable items={items} cpvLabels={cpvLabels} />
      </div>
      <div className="grid gap-4 md:hidden">
        {items.map((item) => (
          <OpportunityCard key={item.id} item={item} cpvLabels={cpvLabels} />
        ))}
      </div>
    </SavedResults>
  );
};
