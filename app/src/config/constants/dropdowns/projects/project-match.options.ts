import { MatchStatusFormOptions } from "@/config/constants/dropdowns/procurement/workflow-form.options";

export const MatchStatusFilterOptions: { id: string; label: string }[] = [{ id: "all", label: "All matches" }, ...MatchStatusFormOptions];

export const MatchSortOptions: { id: "score" | "deadline" | "published_at" | "created_at"; label: string }[] = [
  { id: "score", label: "Match score" },
  { id: "deadline", label: "Deadline" },
  { id: "published_at", label: "Newest published" },
  { id: "created_at", label: "Recently matched" },
];

export const MinScoreFilterOptions: { id: string; label: string }[] = [
  { id: "0", label: "Any score" },
  { id: "50", label: "50 and above" },
  { id: "60", label: "60 and above" },
  { id: "70", label: "70 and above" },
  { id: "80", label: "80 and above (high)" },
  { id: "90", label: "90 and above" },
];
