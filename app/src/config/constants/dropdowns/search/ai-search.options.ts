/** Example natural-language prompts shown on the AI search / assistant page. */
export const AiSearchExampleOptions: { id: string; label: string }[] = [
  { id: "crete-software", label: "Find active competitions in Crete under €50,000 related to software" },
  { id: "similar-won", label: "Show me similar competitions that were won during the last two years" },
  { id: "municipalities", label: "Which municipalities bought similar services?" },
  { id: "avg-price", label: "What was the average winning price?" },
  { id: "upcoming-match", label: "Find upcoming opportunities that match my company" },
];

/** Display labels for structured query parameters returned by AI search. */
export const AiSearchParamOptions: { id: string; label: string }[] = [
  { id: "q", label: "Keyword" },
  { id: "cpv", label: "CPV" },
  { id: "region", label: "Region" },
  { id: "status", label: "Status" },
  { id: "min_budget", label: "Min budget" },
  { id: "max_budget", label: "Max budget" },
  { id: "min_value", label: "Min value" },
  { id: "max_value", label: "Max value" },
  { id: "deadline_from", label: "Deadline from" },
  { id: "deadline_to", label: "Deadline to" },
  { id: "published_from", label: "Published from" },
  { id: "date_from", label: "From" },
  { id: "date_to", label: "To" },
  { id: "months", label: "Months" },
  { id: "order_by", label: "Sort" },
  { id: "filter", label: "Advanced filter" },
];

export const AiSearchScopeOptions: { id: string; label: string }[] = [
  { id: "opportunities", label: "Opportunities" },
  { id: "consultations", label: "Consultations" },
  { id: "historical", label: "Historical records" },
];

export const AiSearchIntentOptions: { id: string; label: string }[] = [
  { id: "list", label: "List records" },
  { id: "statistics", label: "Statistics" },
  { id: "top_suppliers", label: "Top suppliers" },
  { id: "top_authorities", label: "Top authorities" },
];

export const AiSearchResultKindOptions: { id: string; label: string }[] = [
  { id: "opportunities", label: "Opportunities" },
  { id: "consultations", label: "Consultations" },
  { id: "contracts", label: "Contracts" },
  { id: "statistics", label: "Statistics" },
  { id: "competitors", label: "Competitors" },
  { id: "authorities", label: "Authorities" },
];

/** Assistant page modes. */
export const AssistantModeOptions: { id: "chat" | "search"; label: string }[] = [
  { id: "chat", label: "Chat" },
  { id: "search", label: "AI search" },
];
