import { Bell, FileSignature, ListChecks, MessageSquareQuote, Scale, Sparkles } from "lucide-react";
import type { LucideIcon } from "lucide-react";

/** Static copy for the public landing page. Long-form facts are shared with the "How it works" content. */

export const LandingNavLinks = [
  { href: "#lifecycle", label: "Lifecycle" },
  { href: "#features", label: "Features" },
  { href: "#story", label: "A day with it" },
  { href: "#sources", label: "Sources" },
];

export interface LandingStatContent {
  value: string;
  label: string;
}

/** Facts from the ingestion setup (see how-it-works content), not marketing estimates. */
export const LandingStats: LandingStatContent[] = [
  { value: "4", label: "official Greek portals monitored" },
  { value: "3h", label: "between checks of the national register" },
  { value: "9,450", label: "CPV categories to filter by" },
  { value: "7", label: "lifecycle stages tracked per tender" },
];

export interface LandingPreviewRow {
  title: string;
  authority: string;
  cpv: string;
  budget: string;
  deadline: string;
  status: "ACTIVE" | "UPCOMING";
  score: number;
}

/** Sample rows for the hero product preview. Shown with a "sample data" caption. */
export const LandingPreviewRows: LandingPreviewRow[] = [
  { title: "Cleaning services for hospital buildings, 24 months", authority: "Regional general hospital · Thessaloniki", cpv: "90910000-9", budget: "€186,400", deadline: "12 days left", status: "ACTIVE", score: 92 },
  { title: "Guarding and security of municipal facilities", authority: "Municipality · Central Macedonia", cpv: "79713000-5", budget: "€74,900", deadline: "19 days left", status: "ACTIVE", score: 71 },
  { title: "Market consultation: disinfection of school units", authority: "Regional unit · Pella", cpv: "90921000-9", budget: "€52,000", deadline: "Consultation", status: "UPCOMING", score: 64 },
];

export const LandingPreviewWhy =
  "Same CPV family as your project, inside your region, and the budget sits mid-range of €20k–€300k. Similar contracts were awarded at 6–11% under budget.";

export interface LandingFeatureContent {
  title: string;
  description: string;
  icon: LucideIcon;
  /** AI-produced feature: rendered with the teal AI treatment (DESIGN.MD reserves teal for AI). */
  ai?: boolean;
}

export const LandingFeatures: LandingFeatureContent[] = [
  { title: "Matched to your projects", description: "Describe what you sell once: categories, regions, budget range. Every new tender is scored against it, and only the ones that fit reach you.", icon: Bell },
  { title: "Explains why it fits", description: "Each match comes with a short note in plain language saying why it fits your project, or why it doesn't.", icon: Sparkles, ai: true },
  { title: "Requirements checklist", description: "A 60-page tender becomes a short summary and a list of the documents, certificates and conditions you'll need.", icon: ListChecks, ai: true },
  { title: "Price intelligence", description: "See who won similar contracts, against whom, and for how much, from awards and payments in the public record.", icon: Scale },
  { title: "Proposal drafts", description: "Start from an AI draft of each section, edit it with your team, keep attachments together and export.", icon: FileSignature, ai: true },
  { title: "An assistant that cites", description: "Ask \"which hospitals bought cleaning services last year?\" and get an answer with links to the records it used.", icon: MessageSquareQuote, ai: true },
];

/** Time stamps that pair with HowItWorksStory, one per step. */
export const LandingStoryStamps = ["Sign-up", "09:00", "Midday", "12:04", "12:10", "12:25", "Afternoon", "Months later"];
