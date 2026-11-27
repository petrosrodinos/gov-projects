export interface AssistantContext {
  project_id?: string;
  opportunity_id?: string;
}

export interface AssistantCitation {
  n: number;
  type: "opportunity" | "consultation" | "contract" | "award" | "supplier" | "authority" | "document" | "statistics" | "project";
  id: string | null;
  title: string;
}

export interface AssistantMessage {
  id: string;
  conversation_id: string;
  role: "user" | "assistant";
  content: string;
  citations: { items?: AssistantCitation[]; suggested_actions?: { type: string; label: string; opportunity_id: string }[]; disclaimer?: string } | [];
  model: string | null;
  created_at: string;
}

export interface Conversation {
  id: string;
  title: string;
  context: AssistantContext;
  created_at: string;
  updated_at: string;
  messages?: AssistantMessage[];
}
