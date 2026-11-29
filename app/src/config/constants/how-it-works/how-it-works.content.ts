import { Bell, Database, FileText, Filter, FolderArchive, Layers, Mail, MonitorSmartphone, Search, Sparkles, Wand2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";

/** Static copy for the "How it works" explainer page. Plain language, written for non-technical users. */

export interface LifecycleStageContent {
  title: string;
  description: string;
  /** True while a company can still act on it (bid, prepare); false once it is market history. */
  actionable: boolean;
}

export const HowItWorksLifecycle: LifecycleStageContent[] = [
  { title: "Consultation", description: "The authority asks the market for input", actionable: true },
  { title: "Upcoming", description: "A purchase is approved but not yet open", actionable: true },
  { title: "Open tender", description: "Companies can submit offers", actionable: true },
  { title: "Deadline", description: "Offers close", actionable: true },
  { title: "Award", description: "A winner is chosen", actionable: false },
  { title: "Contract", description: "The deal is signed", actionable: false },
  { title: "Payment", description: "The supplier is paid", actionable: false },
];

export interface FlowStepContent {
  title: string;
  description: string;
  who: string;
  icon: LucideIcon;
}

export const HowItWorksFlow: FlowStepContent[] = [
  { title: "Collect", description: "Visits the official procurement sites every few hours and picks up anything new.", who: "Gov. sources", icon: Search },
  { title: "Tidy up", description: "Merges the same tender seen on different sites into one clean record.", who: "Database", icon: Layers },
  { title: "Match", description: "Compares each tender with your projects: topic, region, budget and deadline.", who: "Your filters + AI", icon: Filter },
  { title: "Alert", description: "Lets you know in the app, and by email a few minutes later.", who: "Email service", icon: Bell },
  { title: "Explain", description: "Summarises the tender and lists what documents you'll need.", who: "AI", icon: Sparkles },
  { title: "Bid", description: "Suggests a price, drafts the proposal and keeps the files together.", who: "AI + file storage", icon: FileText },
];

export interface SourceContent {
  tag: string;
  title: string;
  description: string;
  frequency: string;
}

export const HowItWorksSources: SourceContent[] = [
  { tag: "ΚΗΜΔΗΣ · KIMDIS", title: "The national procurement register", description: "The main source. Every public purchase must be published here: plans, tenders, winners, contracts and payments.", frequency: "Checked every 3 hours" },
  { tag: "Διαβουλεύσεις", title: "Public consultations", description: "Early warnings. Authorities ask the market for feedback before they launch a tender.", frequency: "Checked every 6 hours" },
  { tag: "ΕΣΗΔΗΣ · Services", title: "Supplies & services portal", description: "Where companies submit offers for goods and services. Used to fill in budgets and exact deadlines.", frequency: "Checked every 4 hours" },
  { tag: "ΕΣΗΔΗΣ · Public Works", title: "Public works portal", description: "The same thing for construction, engineering and technical studies.", frequency: "Checked every 4 hours" },
  { tag: "CPV", title: "The official category list", description: "About 9,450 standard codes that label what's being bought, such as 90910000 for cleaning services. Used for filtering.", frequency: "Refreshed weekly" },
  { tag: "ΕΕΕΣ · ESPD", title: "Bidder declaration form", description: "The app doesn't submit it. It tells you when a tender probably needs it and links you to the official site.", frequency: "Guidance only" },
];

export interface HelperServiceContent {
  name: string;
  provider: string;
  summary: string;
  description: string;
  icon: LucideIcon;
}

export const HowItWorksHelpers: HelperServiceContent[] = [
  { name: "The AI", provider: "OpenAI", summary: "Reads and writes for you.", description: "It summarises long tender documents, pulls out requirements, explains why a tender fits you, suggests prices, drafts proposals and answers questions. Each company has a usage limit so costs stay under control.", icon: Wand2 },
  { name: "The memory", provider: "PostgreSQL database", summary: "Keeps everything permanently.", description: "Tenders, companies, projects, users, proposals and the history of who won what.", icon: Database },
  { name: "The to-do list", provider: "Redis + job queues", summary: "Organises background work.", description: "It queues up thousands of small jobs (fetch this, check that, send this email) and makes sure each runs once. It also remembers recent answers so pages load faster.", icon: Layers },
  { name: "The filing cabinet", provider: "Google Cloud Storage", summary: "Stores files safely.", description: "Attachments you add to your proposals live here.", icon: FolderArchive },
  { name: "The postman", provider: "Resend email", summary: "Sends emails.", description: "Alerts about new tenders, sign-in codes and team invitations. Alerts are bundled and sent after a short wait, so you get one email instead of ten.", icon: Mail },
  { name: "The website", provider: "This app + its server", summary: "What you see and click.", description: "The website talks to the server, which does the work and talks to all the services above.", icon: MonitorSmartphone },
];

export const HowItWorksStory: string[] = [
  "When they signed up, the AI read their company description and suggested a project: cleaning services in Central Macedonia, €20k to €300k.",
  "At 09:00 a hospital publishes a cleaning tender on KIMDIS. By midday the app has collected it and filled in the deadline from the services portal.",
  "The tender matches the category, region and budget, so it scores high. The AI adds a short note on why it fits.",
  "The team sees it in the app and gets one email a few minutes later.",
  "They open it and read a one-paragraph summary and a checklist of required documents, including a flag that the ESPD form is likely needed.",
  "The app shows what similar contracts were awarded for in the past, and the AI suggests a price range and gives a bid or no-bid view.",
  "They click Create proposal. The AI drafts each section, the team edits it together, adds attachments and exports it.",
  "Months later, the award and contract show up automatically, and the result becomes part of the market history.",
];

export interface AiFeatureContent {
  title: string;
  description: string;
}

export const HowItWorksAiFeatures: AiFeatureContent[] = [
  { title: "Summaries", description: "Turns a 60-page tender into a few lines you can read in seconds." },
  { title: "Requirements checklist", description: "Lists the documents, certificates and conditions needed to take part." },
  { title: "Match explanation", description: "Says in plain words why a tender fits your project, or why it doesn't." },
  { title: "Bid advice and pricing", description: "Weighs the risks and suggests a price based on similar past awards." },
  { title: "Proposal drafts", description: "Writes a first version of each section, which you can regenerate or edit." },
  { title: "Assistant", description: "Answers questions like \"which hospitals bought cleaning services last year?\" and shows the records it used." },
  { title: "Smart search", description: "Understands everyday wording and turns it into the right filters." },
  { title: "Setup help", description: "Suggests your company's offering and first projects during onboarding." },
];

export interface SafeguardContent {
  title: string;
  description: string;
  warning?: boolean;
}

export const HowItWorksSafeguards: SafeguardContent[] = [
  { title: "Closed means closed", description: "A tender past its deadline is never shown as something you can still bid on.", warning: true },
  { title: "Polite to government sites", description: "The app limits how fast it asks for data, and backs off if a site is slow or busy." },
  { title: "The AI shows its sources", description: "The assistant answers only from records in the app and cites them, so you can check." },
  { title: "AI costs stay capped", description: "Each company has a usage quota, and the slower, more expensive AI is only used where it pays off." },
  { title: "Not an official system", description: "You still submit offers on the government portals. The app prepares you for that." },
  { title: "Something broke? It notices", description: "If a government site changes its layout, the app stops instead of saving wrong data, and admins see it on a health page." },
];

export const HowItWorksIntroTags = ["Finds tenders", "Filters them for you", "Explains them", "Helps you bid"];
