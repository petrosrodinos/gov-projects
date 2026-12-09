import type { FC } from "react";
import { LandingNav } from "./components/landing-nav";
import { Hero } from "./components/hero";
import { LifecycleBand } from "./components/lifecycle-band";
import { FeaturesGrid } from "./components/features-grid";
import { StoryTimeline } from "./components/story-timeline";
import { SourcesAndSafeguards } from "./components/sources-and-safeguards";
import { ClosingCta } from "./components/closing-cta";

/** Public landing page at `/`. Guests only: the route sends signed-in users to the dashboard. */
const LandingPage: FC = () => (
    <div className="min-h-svh bg-background">
      <LandingNav />
      <main>
        <Hero />
        <LifecycleBand />
        <FeaturesGrid />
        <StoryTimeline />
        <SourcesAndSafeguards />
        <ClosingCta />
      </main>
    </div>
);

export default LandingPage;
