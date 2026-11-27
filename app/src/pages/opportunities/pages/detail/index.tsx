import { useCallback, type FC } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { PageContainer } from "@/components/ui/page-header";
import { DisclaimerBanner } from "@/components/ui/disclaimer-banner";
import { DetailSkeleton } from "@/components/ui/table-skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Routes } from "@/routes/routes";
import { useUiStore } from "@/stores/ui";
import { OpportunityDetailTabOptions } from "@/config/constants/dropdowns/procurement/opportunity-detail.options";
import { useGetOpportunity } from "@/features/opportunities/hooks/use-opportunities";
import type { OpportunityDetailTab } from "@/features/opportunities/interfaces/opportunities.interfaces";
import { DetailHeader } from "./components/detail-header";
import { DetailRail } from "./components/detail-rail";
import { OverviewTab } from "./components/overview-tab";
import { RequirementsTab } from "./components/requirements-tab";
import { DocumentsTab } from "./components/documents-tab";
import { HistoryTab } from "./components/history-tab";
import { PricingTab } from "./components/pricing-tab";
import { BidTab } from "./components/bid-tab";
import { CollaborationTab } from "./components/collaboration-tab";
import { ProposalTab } from "./components/proposal-tab";

const TAB_IDS = OpportunityDetailTabOptions.map((t) => t.id);

const OpportunityDetailPage: FC = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get("tab") as OpportunityDetailTab | null;
  const tab: OpportunityDetailTab = rawTab && TAB_IDS.includes(rawTab) ? rawTab : "overview";
  const disclaimerDismissed = useUiStore((s) => s.disclaimerDismissed);
  const dismissDisclaimer = useUiStore((s) => s.dismissDisclaimer);
  const { data: opportunity, isPending, isError, error, refetch } = useGetOpportunity(id);

  const setTab = useCallback(
    (next: OpportunityDetailTab) =>
      setSearchParams(
        (prev) => {
          const sp = new URLSearchParams(prev);
          if (next === "overview") sp.delete("tab");
          else sp.set("tab", next);
          return sp;
        },
        { replace: true },
      ),
    [setSearchParams],
  );

  const back = (
    <Button asChild variant="ghost" size="sm" className="-ml-2 h-8 text-muted-foreground">
      <Link to={Routes.opportunities.root}>
        <ArrowLeft /> Opportunities
      </Link>
    </Button>
  );

  if (isPending) {
    return (
      <PageContainer>
        {back}
        <DetailSkeleton />
      </PageContainer>
    );
  }

  if (isError || !opportunity) {
    return (
      <PageContainer>
        {back}
        <div className="rounded-lg border border-border bg-card">
          <EmptyState icon={AlertTriangle} title="Opportunity unavailable" description={error?.message ?? "This opportunity could not be found."} action={<Button onClick={() => refetch()}>Try again</Button>} />
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer className="space-y-5">
      {back}
      {!disclaimerDismissed && <DisclaimerBanner onDismiss={dismissDisclaimer} />}
      <DetailHeader opportunity={opportunity} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <aside className="min-w-0 lg:order-2" aria-label="Opportunity summary">
          <DetailRail opportunity={opportunity} onNavigateTab={setTab} />
        </aside>

        <div className="min-w-0 lg:order-1">
          <Tabs value={tab} onValueChange={(v) => setTab(v as OpportunityDetailTab)}>
            <div className="scrollbar-none -mx-4 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
              <TabsList className="w-max">
                {OpportunityDetailTabOptions.map((t) => (
                  <TabsTrigger key={t.id} value={t.id} className="text-[13px]">
                    {t.label}
                    {t.id === "collaboration" && opportunity._count.comments + opportunity._count.tasks > 0 && <span className="ml-1.5 rounded-full bg-surface-soft px-1.5 text-[11px] tabular-nums text-muted-foreground">{opportunity._count.comments + opportunity._count.tasks}</span>}
                    {t.id === "proposal" && opportunity.proposals.length > 0 && <span className="ml-1.5 rounded-full bg-surface-soft px-1.5 text-[11px] tabular-nums text-muted-foreground">{opportunity.proposals.length}</span>}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
            <TabsContent value="overview" className="mt-4">
              <OverviewTab opportunity={opportunity} />
            </TabsContent>
            <TabsContent value="requirements" className="mt-4">
              <RequirementsTab opportunity={opportunity} />
            </TabsContent>
            <TabsContent value="documents" className="mt-4">
              <DocumentsTab opportunity={opportunity} />
            </TabsContent>
            <TabsContent value="history" className="mt-4">
              <HistoryTab opportunity={opportunity} />
            </TabsContent>
            <TabsContent value="pricing" className="mt-4">
              <PricingTab opportunity={opportunity} />
            </TabsContent>
            <TabsContent value="bid" className="mt-4">
              <BidTab opportunity={opportunity} />
            </TabsContent>
            <TabsContent value="collaboration" className="mt-4">
              <CollaborationTab opportunity={opportunity} />
            </TabsContent>
            <TabsContent value="proposal" className="mt-4">
              <ProposalTab opportunity={opportunity} />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </PageContainer>
  );
};

export default OpportunityDetailPage;
