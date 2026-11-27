import { useState, type FC } from "react";
import { Link } from "react-router-dom";
import { Bell, CalendarClock, FolderKanban, Gavel, Plus, Sparkles, Star, Target, TrendingUp, Bookmark, MessagesSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { KpiCard } from "@/components/ui/kpi-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DeadlineIndicator } from "@/components/ui/deadline-indicator";
import { ChartCard, SimpleAreaChart } from "@/components/ui/charts";
import { useGetDashboard } from "@/features/dashboard/hooks/use-dashboard";
import { useGetProjects } from "@/features/projects/hooks/use-projects";
import { useAuthStore } from "@/stores/auth";
import { useUiStore } from "@/stores/ui";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";
import { TaskPriorityFormOptions } from "@/config/constants/dropdowns/jobs/task-form.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { Routes } from "@/routes/routes";
import { cn } from "@/lib/utils";
import { OpportunityRow } from "./components/opportunity-row";
import { DashboardSection, SectionEmpty } from "./components/dashboard-section";

const DashboardPage: FC = () => {
  const [projectId, setProjectId] = useState<string>("all");
  const { data, isLoading } = useGetDashboard(projectId === "all" ? undefined : projectId);
  const { data: projects } = useGetProjects({ status: "ACTIVE" });
  const name = useAuthStore((s) => s.full_name);
  const openAssistant = useUiStore((s) => s.openAssistant);

  const k = data?.kpis;

  return (
    <PageContainer>
      <PageHeader
        title={`Good ${new Date().getHours() < 12 ? "morning" : new Date().getHours() < 18 ? "afternoon" : "evening"}${name ? `, ${name.split(" ")[0]}` : ""}`}
        documentTitle="Dashboard"
        description="What appeared, what matters, what's due — and what's happening in your market."
        actions={
          <>
            <Select value={projectId} onValueChange={setProjectId}>
              <SelectTrigger className="h-9 w-[200px]" aria-label="Filter dashboard by project">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All projects</SelectItem>
                {(projects ?? []).map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="ai" onClick={() => openAssistant()}>
              <Sparkles /> Ask AI
            </Button>
          </>
        }
      />

      {!isLoading && data && !data.has_projects && (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState
            icon={FolderKanban}
            title="Create your first project"
            description="Projects define what you monitor — keywords, CPV codes, budget, regions. Matching opportunities and alerts appear here automatically."
            action={
              <Button asChild>
                <Link to={Routes.projects.new}>
                  <Plus /> New project
                </Link>
              </Button>
            }
          />
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="New opportunities (7 days)" value={formatNumber(k?.new_opportunities_7d ?? 0)} icon={Target} loading={isLoading} to={`${Routes.opportunities.root}?order_by=published_at`} caption="Matched to your projects" />
        <KpiCard label="Highly relevant · active" value={formatNumber(k?.high_relevance_active ?? 0)} icon={Star} loading={isLoading} to={`${Routes.opportunities.root}?biddable=true&min_score=80&order_by=score`} caption="Match score ≥ 80, still biddable" />
        <KpiCard label="Deadlines in 14 days" value={formatNumber(k?.deadlines_14d ?? 0)} icon={CalendarClock} loading={isLoading} to={`${Routes.opportunities.root}?biddable=true&order_by=deadline`} caption="Matched or tracked" />
        <KpiCard label="Active bids" value={formatNumber(k?.active_bids ?? 0)} icon={Gavel} loading={isLoading} to={`${Routes.opportunities.root}?workflow_status=BID,PROPOSAL,SUBMITTED`} caption="Bid · Proposal · Submitted" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard label="Open matched value" value={formatMoney(k?.active_matched_value ?? 0, true)} icon={TrendingUp} loading={isLoading} caption={`${formatNumber(k?.active_matched ?? 0)} active opportunities (estimated, excl. VAT)`} />
        <KpiCard label="Open consultations" value={formatNumber(k?.open_consultations ?? 0)} icon={MessagesSquare} loading={isLoading} to={Routes.consultations.root} caption="Upcoming procurement signals" />
        <KpiCard label="Saved opportunities" value={formatNumber(k?.saved ?? 0)} icon={Bookmark} loading={isLoading} to={`${Routes.opportunities.root}?saved=true`} />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <DashboardSection title="Top matches" description="Best-scoring active and upcoming opportunities" to={`${Routes.opportunities.root}?order_by=score&status=ACTIVE,UPCOMING`} loading={isLoading}>
          {data?.top_matches.length ? data.top_matches.map((o) => <OpportunityRow key={o.id} opportunity={o} />) : <SectionEmpty>{data?.has_projects ? "No active or upcoming matches scoring 60+ yet. Lower-scoring matches are in each project's Opportunities tab." : "No matches yet. Matching runs automatically after you create a project and as new data arrives."}</SectionEmpty>}
        </DashboardSection>
        <DashboardSection title="Upcoming deadlines" description="Active competitions closing in the next 14 days" to={`${Routes.opportunities.root}?biddable=true&order_by=deadline`} loading={isLoading}>
          {data?.upcoming_deadlines.length ? data.upcoming_deadlines.map((o) => <OpportunityRow key={o.id} opportunity={o} />) : <SectionEmpty>No deadlines in the next 14 days for matched or tracked opportunities.</SectionEmpty>}
        </DashboardSection>
        <DashboardSection title="New opportunities" description="Published in the last 7 days" to={`${Routes.opportunities.root}?order_by=published_at`} loading={isLoading}>
          {data?.new_opportunities.length ? data.new_opportunities.map((o) => <OpportunityRow key={o.id} opportunity={o} />) : <SectionEmpty>Nothing new this week.</SectionEmpty>}
        </DashboardSection>
        <DashboardSection title="Consultations" description="Open preliminary market consultations in your CPVs" to={Routes.consultations.root} loading={isLoading}>
          {data?.consultations.length ? (
            data.consultations.map((c) => (
              <Link key={c.id} to={Routes.consultations.detail(c.id)} className="block border-b border-border px-4 py-3 last:border-b-0 hover:bg-surface-soft">
                <p className="line-clamp-2 text-[14px] font-medium leading-snug">{c.title}</p>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
                  <span className="truncate">{c.authority_name ?? "Authority unavailable"}</span>
                  <DeadlineIndicator deadline={c.comment_deadline} compact />
                </div>
              </Link>
            ))
          ) : (
            <SectionEmpty>No open consultations right now.</SectionEmpty>
          )}
        </DashboardSection>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <ChartCard
          className="xl:col-span-2"
          title="Market trend"
          description="Contracts signed per month in your market (last 12 months)"
          table={{ columns: [{ key: "period", label: "Month" }, { key: "competitions", label: "Contracts", align: "right", format: "number" }, { key: "total_value", label: "Total value", align: "right", format: "money" }], rows: data?.market_trend ?? [] }}
        >
          {data?.market_trend.length ? <SimpleAreaChart data={data.market_trend} xKey="period" yKey="total_value" format="money" /> : <SectionEmpty>Not enough historical data yet.</SectionEmpty>}
        </ChartCard>
        <div className="space-y-6">
          <DashboardSection title="Recent awards" description="Awards on matched or tracked opportunities" loading={isLoading}>
            {data?.recent_awards.length ? data.recent_awards.map((o) => <OpportunityRow key={o.id} opportunity={o} showScore={false} />) : <SectionEmpty>No recent awards.</SectionEmpty>}
          </DashboardSection>
          <DashboardSection title="My tasks" to={Routes.tasks} loading={isLoading}>
            {data?.my_tasks.length ? (
              <ul>
                {data.my_tasks.map((t) => (
                  <li key={t.id} className="border-b border-border px-4 py-2.5 last:border-b-0">
                    <p className="text-[13px] font-medium">{t.title}</p>
                    <p className="text-caption text-muted-foreground">
                      {getDropdownOptionLabel(TaskPriorityFormOptions, t.priority)}
                      {t.due_date && <span className={cn(new Date(t.due_date) < new Date() && "text-danger")}> · due {formatDate(t.due_date)}</span>}
                      {t.opportunity && (
                        <>
                          {" · "}
                          <Link to={Routes.opportunities.detail(t.opportunity.id)} className="text-primary hover:underline">
                            {t.opportunity.title.slice(0, 40)}
                          </Link>
                        </>
                      )}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <SectionEmpty>No open tasks assigned to you.</SectionEmpty>
            )}
          </DashboardSection>
        </div>
      </div>

      {!!data?.projects.length && (
        <section aria-label="Opportunities by project">
          <h2 className="text-section-title mb-3">By project</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {data.projects.map((p) => (
              <Link key={p.id} to={Routes.projects.detail(p.id)} className="rounded-lg border border-border bg-card px-4 py-3 hover:shadow-lift">
                <div className="flex items-center gap-2">
                  <span className="size-2 rounded-full" style={{ background: p.color ?? "var(--primary)" }} aria-hidden />
                  <span className="truncate text-card-title">{p.name}</span>
                </div>
                <div className="mt-2 flex items-baseline gap-4 text-[13px] text-muted-foreground">
                  <span>
                    <strong className="text-kpi text-[20px] text-foreground">{formatNumber(p.active)}</strong> active
                  </span>
                  {p.new > 0 && (
                    <span className="inline-flex items-center gap-1 text-primary">
                      <Bell className="size-3" /> {formatNumber(p.new)} new
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </PageContainer>
  );
};

export default DashboardPage;
