import { useMemo, useState, type FC } from "react";
import { Link } from "react-router-dom";
import { AtSign, Bell, BellOff, CalendarClock, CheckCheck, ClipboardList, Flame, History, MessagesSquare, RefreshCw, Search, Settings2, Target, UserCheck, Wallet, Info, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { useGetNotifications, useMarkAllNotificationsRead, useMarkNotificationRead } from "@/features/notifications/hooks/use-notifications";
import type { AppNotification, NotificationQuery } from "@/features/notifications/interfaces/notifications.interfaces";
import { useGetProjects } from "@/features/projects/hooks/use-projects";
import { NotificationReadFilterOptions, NotificationTypeFilterOptions } from "@/config/constants/dropdowns/notifications/notification-filter.options";
import { NotificationTypeFormOptions } from "@/config/constants/dropdowns/notifications/notification-form.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { formatDateTime, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Routes } from "@/routes/routes";

const TYPE_ICON: Record<string, LucideIcon> = {
  NEW_MATCH: Target,
  HIGH_SCORE_MATCH: Flame,
  BUDGET_MATCH: Wallet,
  DEADLINE_APPROACHING: CalendarClock,
  NEW_CONSULTATION: MessagesSquare,
  STATUS_CHANGED: RefreshCw,
  SIMILAR_HISTORICAL: History,
  ASSIGNMENT: UserCheck,
  MENTION: AtSign,
  TASK_ASSIGNED: ClipboardList,
  SAVED_SEARCH_RESULTS: Search,
  SYSTEM: Info,
};

const ALL = "all";

const dayBucket = (iso: string) => {
  const d = new Date(iso);
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const diffDays = Math.floor((start.getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86_400_000);
  return diffDays <= 0 ? "Today" : diffDays === 1 ? "Yesterday" : diffDays < 7 ? "Earlier this week" : "Older";
};

const NotificationItem: FC<{ n: AppNotification; onMarkRead: () => void; marking: boolean }> = ({ n, onMarkRead, marking }) => {
  const Icon = TYPE_ICON[n.type] ?? Bell;
  const unread = !n.read_at;
  const items = n.data?.items ?? [];
  const inAppUrl = n.data?.url?.startsWith("/") && !n.data.url.startsWith("//") ? n.data.url : null;
  const primaryLink = n.opportunity_id ? Routes.opportunities.detail(n.opportunity_id) : n.data?.task_id ? Routes.tasks : n.project_id ? Routes.projects.detail(n.project_id) : inAppUrl;

  return (
    <li className={cn("flex gap-3 px-4 py-3 sm:px-5", unread ? "bg-primary-soft/60" : "bg-card")}>
      <div className="relative mt-0.5 shrink-0">
        <span className="flex size-8 items-center justify-center rounded-full bg-surface-soft">
          <Icon className="size-4 text-muted-foreground" aria-hidden />
        </span>
        {unread && <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-card bg-primary" aria-label="Unread" />}
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {primaryLink ? (
            <Link to={primaryLink} onClick={() => unread && onMarkRead()} className={cn("text-sm hover:text-primary hover:underline", unread ? "font-semibold" : "font-medium")}>
              {n.title}
            </Link>
          ) : (
            <span className={cn("text-sm", unread ? "font-semibold" : "font-medium")}>{n.title}</span>
          )}
          {n.group_count > 1 && <span className="rounded-full bg-surface-soft px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-body">×{n.group_count}</span>}
        </div>
        {n.body && <p className="text-[13px] text-body">{n.body}</p>}
        {items.length > 0 && (
          <ul className="space-y-0.5 border-l-2 border-hairline-strong pl-3">
            {items.slice(0, 5).map((it) => (
              <li key={it.id} className="flex min-w-0 items-baseline gap-2 text-[13px]">
                <Link to={it.kind === "consultation" ? Routes.consultations.detail(it.id) : Routes.opportunities.detail(it.id)} onClick={() => unread && onMarkRead()} className="truncate text-primary hover:underline" title={it.label}>
                  {it.label}
                </Link>
                {it.meta && <span className="shrink-0 text-caption text-muted-foreground">{it.meta}</span>}
              </li>
            ))}
            {items.length > 5 && <li className="text-caption text-muted-foreground">+{items.length - 5} more</li>}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted-foreground">
          <span title={formatDateTime(n.created_at) ?? undefined}>{formatRelative(n.created_at)}</span>
          <span>{getDropdownOptionLabel(NotificationTypeFormOptions, n.type)}</span>
          {n.project && (
            <Link to={Routes.projects.detail(n.project.id)} className="inline-flex items-center gap-1.5 rounded-sm bg-surface-soft px-1.5 py-0.5 font-medium text-body hover:text-primary">
              <span className="size-2 rounded-full bg-muted-foreground" style={n.project.color ? { backgroundColor: n.project.color } : undefined} aria-hidden />
              {n.project.name}
            </Link>
          )}
        </div>
      </div>
      {unread && (
        <Button variant="ghost" size="sm" onClick={onMarkRead} disabled={marking} className="shrink-0 self-start" aria-label={`Mark “${n.title}” as read`}>
          <CheckCheck /> <span className="hidden sm:inline">Mark read</span>
        </Button>
      )}
    </li>
  );
};

const NotificationsPage: FC = () => {
  const [readFilter, setReadFilter] = useState<"unread" | "all">("unread");
  const [type, setType] = useState(ALL);
  const [projectId, setProjectId] = useState(ALL);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);

  const query: NotificationQuery = { page, limit, unread: readFilter === "unread" || undefined, type: type === ALL ? undefined : type, project_id: projectId === ALL ? undefined : projectId };
  const { data, isPending, isError, error, refetch } = useGetNotifications(query);
  const { data: projects } = useGetProjects();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();

  const groups = useMemo(() => {
    const out: { label: string; items: AppNotification[] }[] = [];
    (data?.data ?? []).forEach((n) => {
      const label = dayBucket(n.created_at);
      const last = out[out.length - 1];
      if (last?.label === label) last.items.push(n);
      else out.push({ label, items: [n] });
    });
    return out;
  }, [data]);

  const filtersActive = type !== ALL || projectId !== ALL;
  const change = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v);
    setPage(1);
  };

  return (
    <PageContainer className="max-w-5xl">
      <PageHeader
        title="Notifications"
        description="New matches, deadlines, consultations and team activity."
        actions={
          <>
            <Button variant="outline" onClick={() => markAll.mutate()} loading={markAll.isPending}>
              {!markAll.isPending && <CheckCheck />} Mark all as read
            </Button>
            <Button asChild variant="ghost">
              <Link to={Routes.settings.notifications}>
                <Settings2 /> Preferences
              </Link>
            </Button>
          </>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={readFilter} onValueChange={change((v: string) => setReadFilter(v as "unread" | "all"))}>
          <TabsList>
            {NotificationReadFilterOptions.map((o) => (
              <TabsTrigger key={o.id} value={o.id}>
                {o.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2 sm:flex">
          <Select value={type} onValueChange={change(setType)}>
            <SelectTrigger className="sm:w-[210px]" aria-label="Filter by type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {NotificationTypeFilterOptions.map((o) => (
                <SelectItem key={o.id} value={o.id}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={projectId} onValueChange={change(setProjectId)}>
            <SelectTrigger className="sm:w-[200px]" aria-label="Filter by project">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All projects</SelectItem>
              {(projects ?? []).map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {isPending ? (
        <div className="space-y-2 rounded-lg border border-border bg-card p-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex gap-3">
              <Skeleton className="size-8 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState icon={BellOff} title="Could not load notifications" description={error.message} action={<Button variant="outline" onClick={() => refetch()}>Try again</Button>} />
        </div>
      ) : !data.data.length ? (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState
            icon={readFilter === "unread" ? CheckCheck : BellOff}
            title={readFilter === "unread" ? "You're all caught up" : "No notifications"}
            description={filtersActive ? "No notifications match these filters." : readFilter === "unread" ? "New matches and reminders will appear here." : "Set up notification rules to be alerted about new opportunities."}
            action={
              filtersActive ? (
                <Button variant="outline" onClick={() => { setType(ALL); setProjectId(ALL); setPage(1); }}>
                  Clear filters
                </Button>
              ) : readFilter === "unread" ? (
                <Button variant="outline" onClick={() => setReadFilter("all")}>
                  Show all notifications
                </Button>
              ) : (
                <Button asChild>
                  <Link to={Routes.settings.notifications}>Set up rules</Link>
                </Button>
              )
            }
          />
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((g) => (
            <section key={g.label} aria-label={g.label} className="overflow-hidden rounded-lg border border-border bg-card">
              <h2 className="border-b border-border bg-surface-soft px-5 py-2 text-overline text-muted-foreground">{g.label}</h2>
              <ul className="divide-y divide-border">
                {g.items.map((n) => (
                  <NotificationItem key={n.id} n={n} onMarkRead={() => markRead.mutate(n.id)} marking={markRead.isPending && markRead.variables === n.id} />
                ))}
              </ul>
            </section>
          ))}
          <PaginationBar page={data.pagination.page} totalPages={data.pagination.total_pages} total={data.pagination.total} limit={data.pagination.limit} onPageChange={setPage} onLimitChange={change(setLimit)} />
        </div>
      )}
    </PageContainer>
  );
};

export default NotificationsPage;
