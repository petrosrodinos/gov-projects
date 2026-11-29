import type { FC } from "react";
import { useSearchParams } from "react-router-dom";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { HowItWorksTabOptions, type HowItWorksTabId } from "@/config/constants/how-it-works/how-it-works-technical.content";
import { OverviewTab } from "./components/overview-tab";
import { UnderTheHoodTab } from "./components/under-the-hood-tab";

const DEFAULT_TAB: HowItWorksTabId = "overview";
const isTab = (v: string | null): v is HowItWorksTabId => HowItWorksTabOptions.some((t) => t.id === v);

/** Explainer page: a plain-language overview tab and a technical "under the hood" tab. Tab is kept in ?tab= so it can be linked. */
const HowItWorksPage: FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get("tab");
  const tab: HowItWorksTabId = isTab(requested) ? requested : DEFAULT_TAB;

  const setTab = (t: string) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (t === DEFAULT_TAB) next.delete("tab");
        else next.set("tab", t);
        return next;
      },
      { replace: true },
    );

  return (
    <PageContainer className="max-w-5xl">
      <PageHeader
        title="How it works"
        overline="About the platform"
        description="The app watches the government's procurement websites around the clock, keeps the tenders that fit your business, explains them in plain language, and helps you decide whether to bid and how."
      />

      <Tabs value={tab} onValueChange={setTab} className="space-y-6">
        <TabsList className="w-max">
          {HowItWorksTabOptions.map((t) => (
            <TabsTrigger key={t.id} value={t.id}>
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="overview" className="mt-0">
          <OverviewTab />
        </TabsContent>
        <TabsContent value="under-the-hood" className="mt-0">
          <UnderTheHoodTab />
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
};

export default HowItWorksPage;
