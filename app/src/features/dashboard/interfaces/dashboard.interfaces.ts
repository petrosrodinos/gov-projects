import type { OpportunityListItem } from "@/features/procurement/interfaces/procurement.interfaces";

export interface DashboardData {
  kpis: {
    new_opportunities_7d: number;
    high_relevance_active: number;
    deadlines_14d: number;
    open_consultations: number;
    active_bids: number;
    saved: number;
    active_matched: number;
    active_matched_value: number;
  };
  new_opportunities: OpportunityListItem[];
  top_matches: OpportunityListItem[];
  upcoming_deadlines: OpportunityListItem[];
  recent_awards: OpportunityListItem[];
  consultations: { id: string; title: string; authority_name: string | null; comment_deadline: string | null; status: string; cpv_codes: string[] }[];
  projects: { id: string; name: string; color: string | null; active: number; new: number }[];
  my_tasks: { id: string; title: string; due_date: string | null; priority: string; status: string; opportunity: { id: string; title: string } | null }[];
  market_trend: { period: string; competitions: number; total_value: number; average_value: number }[];
  has_projects: boolean;
  generated_at: string;
}
