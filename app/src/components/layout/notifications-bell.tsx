import { Bell, CheckCheck } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetNotifications, useMarkAllNotificationsRead, useMarkNotificationRead, useUnreadCount } from "@/features/notifications/hooks/use-notifications";
import type { AppNotification } from "@/features/notifications/interfaces/notifications.interfaces";
import { formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Routes } from "@/routes/routes";

export const notificationTarget = (n: AppNotification): string => {
  const items = n.data?.items ?? [];
  if (n.data?.url?.startsWith("/") && !n.data.url.startsWith("//")) return n.data.url;
  if (n.opportunity_id) return Routes.opportunities.detail(n.opportunity_id);
  if (items.length === 1) return items[0].kind === "consultation" ? Routes.consultations.detail(items[0].id) : Routes.opportunities.detail(items[0].id);
  if (n.project_id) return Routes.projects.tab(n.project_id, "opportunities");
  return Routes.notifications;
};

/** Topbar bell with unread count and a compact recent list. */
export function NotificationsBell() {
  const { data: unread } = useUnreadCount();
  const { data, isLoading } = useGetNotifications({ limit: 8 });
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const navigate = useNavigate();
  const count = unread?.count ?? 0;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={`Notifications${count ? `, ${count} unread` : ""}`}>
          <Bell />
          {count > 0 && <span className="absolute right-1 top-1 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-primary-foreground">{count > 99 ? "99+" : count}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(380px,92vw)] p-0">
        <div className="flex items-center justify-between border-b px-4 py-2.5">
          <span className="text-card-title">Notifications</span>
          <Button variant="ghost" size="sm" onClick={() => markAll.mutate()} disabled={!count} loading={markAll.isPending}>
            <CheckCheck /> Mark all read
          </Button>
        </div>
        <ScrollArea className="max-h-[380px]">
          {isLoading ? (
            <div className="space-y-2 p-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : !data?.data.length ? (
            <p className="px-4 py-8 text-center text-[13px] text-muted-foreground">You're all caught up.</p>
          ) : (
            <ul>
              {data.data.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (!n.read_at) markRead.mutate(n.id);
                      navigate(notificationTarget(n));
                    }}
                    className={cn("flex w-full gap-3 border-b px-4 py-3 text-left hover:bg-accent", !n.read_at && "bg-primary-soft")}
                  >
                    {!n.read_at && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium">{n.title}</p>
                      {n.body && <p className="truncate text-caption text-muted-foreground">{n.body}</p>}
                      <p className="text-caption text-muted-foreground">
                        {n.project?.name ? `${n.project.name} · ` : ""}
                        {formatRelative(n.updated_at)}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </ScrollArea>
        <div className="border-t p-2 text-center">
          <Button asChild variant="link" size="sm">
            <Link to={Routes.notifications}>View all notifications</Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
