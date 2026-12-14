import type { FC } from "react";
import { useSearchParams } from "react-router-dom";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SavedCompetitionsTab } from "./components/saved-competitions-tab";
import { SavedConsultationsTab } from "./components/saved-consultations-tab";
import { SavedOpportunitiesTab } from "./components/saved-opportunities-tab";
import { SavedSearchesTab } from "./components/saved-searches-tab";

const SavedTabs = { OPPORTUNITIES: "opportunities", CONSULTATIONS: "consultations", COMPETITIONS: "competitions", SEARCHES: "searches" } as const;
type SavedTab = (typeof SavedTabs)[keyof typeof SavedTabs];

const TAB_LABELS: Record<SavedTab, string> = { opportunities: "Opportunities", consultations: "Consultations", competitions: "Competitions", searches: "Searches" };
const parseTab = (v: string | null): SavedTab => ((Object.values(SavedTabs) as string[]).includes(v ?? "") ? (v as SavedTab) : SavedTabs.OPPORTUNITIES);

/** Everything the organization saved, in one place: opportunities, consultations, competitions (awards / contracts) and saved searches. */
const SavedPage: FC = () => {
  const [sp, setSp] = useSearchParams();
  const tab = parseTab(sp.get("tab"));
  // Switching tabs starts from a clean URL: paging and the competitions sub-tab belong to a single tab.
  const onTabChange = (next: string) => setSp(next === SavedTabs.OPPORTUNITIES ? {} : { tab: next }, { replace: true });

  return (
    <PageContainer>
      <PageHeader title="Saved" description="Opportunities, consultations and competitions your organization saved, plus reusable searches." />
      <Tabs value={tab} onValueChange={onTabChange}>
        <TabsList>
          {(Object.values(SavedTabs) as SavedTab[]).map((t) => (
            <TabsTrigger key={t} value={t}>
              {TAB_LABELS[t]}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value={SavedTabs.OPPORTUNITIES} className="mt-4">
          <SavedOpportunitiesTab />
        </TabsContent>
        <TabsContent value={SavedTabs.CONSULTATIONS} className="mt-4">
          <SavedConsultationsTab />
        </TabsContent>
        <TabsContent value={SavedTabs.COMPETITIONS} className="mt-4">
          <SavedCompetitionsTab />
        </TabsContent>
        <TabsContent value={SavedTabs.SEARCHES} className="mt-4">
          <SavedSearchesTab />
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
};

export default SavedPage;
