import { useState, type FC } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, ListChecks, MoreHorizontal, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import { PaginationBar } from "@/components/ui/pagination-bar";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import { useDeleteTask, useGetTasks, useUpdateTask } from "@/features/collaboration/hooks/use-collaboration";
import type { Task, TaskQuery, TaskStatus } from "@/features/collaboration/interfaces/collaboration.interfaces";
import { useGetMe } from "@/features/auth/hooks/use-auth";
import { hasOrgRole } from "@/features/organizations/interfaces/organizations.interfaces";
import { useOrganizationStore } from "@/stores/organization";
import { TaskPriorityFormOptions, TaskStatusFilterOptions, TaskStatusFormOptions } from "@/config/constants/dropdowns/jobs/task-form.options";
import { TaskSortOptions, TaskViewOptions } from "@/config/constants/dropdowns/jobs/task-view.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { daysUntil, formatDate, initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Routes } from "@/routes/routes";
import { TaskFormDialog } from "./components/task-form-dialog";

type View = (typeof TaskViewOptions)[number]["id"];

const PRIORITY_TONE: Record<string, string> = {
  LOW: "text-muted-foreground bg-muted",
  MEDIUM: "text-info bg-info/12",
  HIGH: "text-warning bg-warning/12",
  URGENT: "text-danger bg-danger/12",
};

const isOpen = (t: Task) => t.status === "TODO" || t.status === "IN_PROGRESS";
const isOverdue = (t: Task) => !!t.due_date && isOpen(t) && (daysUntil(t.due_date) ?? 0) < 0;

const PriorityPill: FC<{ priority: string }> = ({ priority }) => <span className={cn("inline-flex items-center rounded-sm px-1.5 py-0.5 text-[11px] font-semibold", PRIORITY_TONE[priority])}>{getDropdownOptionLabel(TaskPriorityFormOptions, priority)}</span>;

const DueDate: FC<{ task: Task }> = ({ task }) => {
  if (!task.due_date) return <span className="text-[13px] text-muted-foreground">No due date</span>;
  const overdue = isOverdue(task);
  const days = daysUntil(task.due_date) ?? 0;
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-medium tabular-nums", overdue ? "text-danger" : isOpen(task) && days <= 2 ? "text-warning" : "text-muted-foreground")}>
      <CalendarClock className="size-3.5" aria-hidden />
      {formatDate(task.due_date)}
      {overdue && <span className="text-[11px] font-semibold uppercase">Overdue</span>}
    </span>
  );
};

const Owner: FC<{ task: Task }> = ({ task }) =>
  task.owner ? (
    <span className="inline-flex min-w-0 items-center gap-2">
      <Avatar className="size-6">
        <AvatarFallback className="bg-primary-soft text-[10px] font-semibold text-primary">{initials(task.owner.full_name ?? task.owner.email)}</AvatarFallback>
      </Avatar>
      <span className="truncate text-[13px]">{task.owner.full_name ?? task.owner.email}</span>
    </span>
  ) : (
    <span className="text-[13px] italic text-muted-foreground">Unassigned</span>
  );

const TasksPage: FC = () => {
  const role = useOrganizationStore((s) => s.role);
  const canEdit = hasOrgRole(role, "MEMBER");
  const { data: me } = useGetMe();
  const [view, setView] = useState<View>("mine");
  const [status, setStatus] = useState("all");
  const [orderBy, setOrderBy] = useState<NonNullable<TaskQuery["order_by"]>>("due_date");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);

  const query: TaskQuery = { page, limit, order_by: orderBy, mine: view === "mine" || undefined, overdue: view === "overdue" || undefined, status: status === "all" ? undefined : [status as TaskStatus] };
  const { data, isPending, isError, error, refetch, isFetching } = useGetTasks(query);
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };
  const openEdit = (t: Task) => {
    setEditing(t);
    setDialogOpen(true);
  };
  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v);
    setPage(1);
  };

  const statusSelect = (t: Task, className?: string) =>
    canEdit ? (
      <Select value={t.status} onValueChange={(s) => updateTask.mutate({ id: t.id, status: s as TaskStatus })}>
        <SelectTrigger className={cn("h-8 w-[140px] text-[13px]", className)} aria-label={`Status of ${t.title}`}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {TaskStatusFormOptions.map((o) => (
            <SelectItem key={o.id} value={o.id}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    ) : (
      <span className="text-[13px]">{getDropdownOptionLabel(TaskStatusFormOptions, t.status)}</span>
    );

  const rowActions = (t: Task) =>
    canEdit && (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`Actions for ${t.title}`}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => openEdit(t)}>Edit</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setDeleting(t)} className="text-danger focus:text-danger">
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );

  const opportunityLink = (t: Task) =>
    t.opportunity ? (
      <Link to={Routes.opportunities.detail(t.opportunity.id)} className="line-clamp-1 text-[13px] text-primary hover:underline" title={t.opportunity.title}>
        {t.opportunity.title}
      </Link>
    ) : (
      <span className="text-[13px] text-muted-foreground">—</span>
    );

  const emptyCopy = view === "overdue" ? { title: "Nothing overdue", description: "Every open task is on schedule." } : view === "mine" ? { title: "No tasks assigned to you", description: "Tasks assigned to you from opportunities or by teammates appear here." } : { title: "No tasks yet", description: "Create tasks to coordinate bid preparation with your team." };

  return (
    <PageContainer>
      <PageHeader
        title="Tasks"
        description="Coordinate bid preparation across your team."
        actions={
          canEdit && (
            <Button onClick={openCreate}>
              <Plus /> New task
            </Button>
          )
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs value={view} onValueChange={resetPage((v: string) => setView(v as View))}>
          <TabsList>
            {TaskViewOptions.map((o) => (
              <TabsTrigger key={o.id} value={o.id}>
                {o.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Select value={status} onValueChange={resetPage(setStatus)}>
            <SelectTrigger className="sm:w-[160px]" aria-label="Filter by status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TaskStatusFilterOptions.map((o) => (
                <SelectItem key={o.id} value={o.id}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={orderBy} onValueChange={resetPage((v: string) => setOrderBy(v as NonNullable<TaskQuery["order_by"]>))}>
            <SelectTrigger className="sm:w-[170px]" aria-label="Sort by">
              <span className="truncate">
                <span className="text-muted-foreground">Sort: </span>
                <SelectValue />
              </span>
            </SelectTrigger>
            <SelectContent>
              {TaskSortOptions.map((o) => (
                <SelectItem key={o.id} value={o.id}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <section className="rounded-lg border border-border bg-card">
        {isPending ? (
          <TableSkeleton rows={6} className="p-4" />
        ) : isError ? (
          <EmptyState icon={ListChecks} title="Could not load tasks" description={error.message} action={<Button variant="outline" onClick={() => refetch()}>Try again</Button>} />
        ) : !data.data.length ? (
          <EmptyState icon={ListChecks} title={emptyCopy.title} description={emptyCopy.description} action={canEdit && view !== "overdue" ? <Button onClick={openCreate}>New task</Button> : undefined} />
        ) : (
          <div className={cn(isFetching && "opacity-70 transition-opacity")}>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <Table className="min-w-[860px]">
                <TableHeader className="bg-surface-soft">
                  <TableRow>
                    <TableHead>Task</TableHead>
                    <TableHead>Opportunity</TableHead>
                    <TableHead>Owner</TableHead>
                    <TableHead>Due</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-12">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.data.map((t) => (
                    <TableRow key={t.id} className={cn(!isOpen(t) && "text-muted-foreground")}>
                      <TableCell className="max-w-[320px]">
                        <button type="button" onClick={() => (canEdit ? openEdit(t) : undefined)} className={cn("line-clamp-2 text-left font-medium", canEdit && "hover:text-primary hover:underline", t.status === "DONE" && "line-through")} disabled={!canEdit}>
                          {t.title}
                        </button>
                        {t.description && <span className="line-clamp-1 text-caption text-muted-foreground">{t.description}</span>}
                      </TableCell>
                      <TableCell className="max-w-[240px]">{opportunityLink(t)}</TableCell>
                      <TableCell className="max-w-[180px]">
                        <Owner task={t} />
                      </TableCell>
                      <TableCell>
                        <DueDate task={t} />
                      </TableCell>
                      <TableCell>
                        <PriorityPill priority={t.priority} />
                      </TableCell>
                      <TableCell>{statusSelect(t)}</TableCell>
                      <TableCell>{rowActions(t)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {/* Mobile cards */}
            <ul className="divide-y divide-border md:hidden">
              {data.data.map((t) => (
                <li key={t.id} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className={cn("font-medium", t.status === "DONE" && "text-muted-foreground line-through")}>{t.title}</p>
                      {opportunityLink(t)}
                    </div>
                    {rowActions(t)}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <PriorityPill priority={t.priority} />
                    <DueDate task={t} />
                    <Owner task={t} />
                  </div>
                  {statusSelect(t, "w-full")}
                </li>
              ))}
            </ul>
            <div className="border-t border-border px-4 py-3">
              <PaginationBar page={data.pagination.page} totalPages={data.pagination.total_pages} total={data.pagination.total} limit={data.pagination.limit} onPageChange={setPage} onLimitChange={resetPage(setLimit)} />
            </div>
          </div>
        )}
      </section>

      <TaskFormDialog open={dialogOpen} task={editing} defaultOwnerId={me?.id} onClose={() => setDialogOpen(false)} />
      <ConfirmationDialog
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete task?"
        description={`“${deleting?.title ?? ""}” will be permanently removed.`}
        confirmText="Delete"
        variant="destructive"
        isLoading={deleteTask.isPending}
        onConfirm={() => deleting && deleteTask.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
      />
    </PageContainer>
  );
};

export default TasksPage;
