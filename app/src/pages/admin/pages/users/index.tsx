import { useState, type FC } from "react";
import { Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { PlatformRoleFormOptions } from "@/config/constants/dropdowns/users/org-role-form.options";
import { useDeleteAdminUser, useGetAdminUsers, useUpdateAdminUser } from "@/features/admin/hooks/use-admin";
import type { AdminUser } from "@/features/admin/interfaces/admin.interfaces";
import { RoleTypes, type RoleType } from "@/features/user/interfaces/user.interface";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { formatDate, formatDateTime, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";
import { AdminPageShell } from "@/pages/admin/components/admin-page-shell";
import { Never, QueryError, TableCard } from "@/pages/admin/components/admin-ui";
import { SearchInput } from "@/pages/admin/components/search-input";
import { useDebouncedValue } from "@/pages/admin/hooks/use-debounced-value";
import { formatInt } from "@/pages/admin/utils/admin-format.utils";

const SelfLock: FC<{ isSelf: boolean; message?: string; children: React.ReactNode }> = ({ isSelf, message = "You cannot change your own role or deactivate yourself.", children }) =>
  isSelf ? (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span tabIndex={0} className="inline-flex">
            {children}
          </span>
        </TooltipTrigger>
        <TooltipContent>{message}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  ) : (
    <>{children}</>
  );

const AdminUsersPage: FC = () => {
  const currentUserId = useAuthStore((s) => s.user_uuid);
  const currentRole = useAuthStore((s) => s.role);
  const isSuperAdmin = currentRole === RoleTypes.SUPER_ADMIN;

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const debouncedSearch = useDebouncedValue(search.trim());

  const [roleChange, setRoleChange] = useState<{ user: AdminUser; role: RoleType } | null>(null);
  const [deactivating, setDeactivating] = useState<AdminUser | null>(null);

  const { data, isPending, isError, error, refetch, isFetching } = useGetAdminUsers({ page, limit, search: debouncedSearch || undefined });
  const updateUser = useUpdateAdminUser();
  const deleteUser = useDeleteAdminUser();
  const [deletingUser, setDeletingUser] = useState<AdminUser | null>(null);

  const userLabel = (u: AdminUser | null | undefined) => u?.full_name || u?.email || "this user";
  const isRowPending = (id: string) => updateUser.isPending && updateUser.variables?.id === id;

  return (
    <AdminPageShell title="Users" description="Platform accounts, platform roles and account status. Organization roles are managed inside each organization.">
      <div className="flex flex-col gap-2 rounded-lg border border-border bg-surface-soft p-3 sm:flex-row sm:items-center">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search by name or email"
          label="Search users"
        />
      </div>

      {isPending ? (
        <TableSkeleton rows={10} />
      ) : isError ? (
        <QueryError message={error.message} onRetry={() => refetch()} />
      ) : (
        <TableCard
          footer={
            data.pagination.total > 0 && (
              <PaginationBar
                page={data.pagination.page}
                totalPages={data.pagination.total_pages}
                total={data.pagination.total}
                limit={data.pagination.limit}
                onPageChange={setPage}
                onLimitChange={(l) => {
                  setLimit(l);
                  setPage(1);
                }}
              />
            )
          }
        >
          {data.data.length === 0 ? (
            <EmptyState icon={Users} title={debouncedSearch ? "No users match your search" : "No users yet"} description={debouncedSearch ? "Try a different name or email." : undefined} />
          ) : (
            <Table className={cn("min-w-[1020px]", isFetching && "opacity-90")}>
              <TableHeader className="bg-surface-soft">
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead className="w-[190px]">Platform role</TableHead>
                  <TableHead className="w-[120px]">Active</TableHead>
                  <TableHead className="text-right">Memberships</TableHead>
                  <TableHead className="text-right">Last login</TableHead>
                  <TableHead className="text-right">Created</TableHead>
                  <TableHead className="w-[1%]">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.map((user) => {
                  const isSelf = user.id === currentUserId;
                  const pending = isRowPending(user.id);
                  // Only super admins may grant or modify super admin.
                  const roleLocked = isSelf || (!isSuperAdmin && user.role === RoleTypes.SUPER_ADMIN);
                  // Staff accounts can only be deleted by super admins.
                  const deleteLocked = isSelf || (!isSuperAdmin && user.role !== RoleTypes.USER);
                  const switchId =`user-active-${user.id}`;
                  return (
                    <TableRow key={user.id} className={cn(!user.is_active && "text-muted-foreground")}>
                      <TableCell className="max-w-[320px]">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-[13px] font-medium text-foreground">{user.full_name || <Never label="No name" />}</span>
                          {isSelf && <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-medium text-primary">You</span>}
                        </div>
                        <div className="truncate text-caption text-muted-foreground">{user.email}</div>
                      </TableCell>
                      <TableCell>
                        <SelfLock isSelf={isSelf}>
                          <Select
                            value={user.role}
                            disabled={roleLocked || pending}
                            onValueChange={(role) => role !== user.role && setRoleChange({ user, role: role as RoleType })}
                          >
                            <SelectTrigger className="h-8 w-[170px]" aria-label={`Platform role for ${user.email}`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {PlatformRoleFormOptions.map((o) => (
                                <SelectItem key={o.id} value={o.id} disabled={o.id === RoleTypes.SUPER_ADMIN && !isSuperAdmin}>
                                  {o.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </SelfLock>
                      </TableCell>
                      <TableCell>
                        <SelfLock isSelf={isSelf}>
                          <div className="flex items-center gap-2">
                            <Switch
                              id={switchId}
                              checked={user.is_active}
                              disabled={isSelf || pending}
                              onCheckedChange={(checked) => (checked ? updateUser.mutate({ id: user.id, data: { is_active: true } }) : setDeactivating(user))}
                            />
                            <label htmlFor={switchId} className="text-[13px]">
                              {user.is_active ? "Active" : "Inactive"}
                            </label>
                          </div>
                        </SelfLock>
                      </TableCell>
                      <TableCell className="text-right text-[13px] tabular-nums">{formatInt(user._count.memberships)}</TableCell>
                      <TableCell className="text-right text-[13px] whitespace-nowrap tabular-nums" title={formatDateTime(user.last_login_at) ?? undefined}>
                        {user.last_login_at ? formatRelative(user.last_login_at) : <Never />}
                      </TableCell>
                      <TableCell className="text-right text-[13px] whitespace-nowrap tabular-nums">{formatDate(user.created_at)}</TableCell>
                      <TableCell>
                        <div className="flex justify-end">
                          <SelfLock isSelf={isSelf} message="You cannot delete your own account.">
                            <Button variant="ghost" size="sm" className="text-danger hover:text-danger" disabled={deleteLocked || pending} onClick={() => setDeletingUser(user)} aria-label={`Delete ${user.email}`}>
                              <Trash2 /> Delete
                            </Button>
                          </SelfLock>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </TableCard>
      )}

      <ConfirmationDialog
        isOpen={!!roleChange}
        onClose={() => setRoleChange(null)}
        title={`Change platform role for ${userLabel(roleChange?.user)}?`}
        description={
          roleChange
            ? `${getDropdownOptionLabel(PlatformRoleFormOptions, roleChange.user.role)} → ${getDropdownOptionLabel(PlatformRoleFormOptions, roleChange.role)}. ${
                roleChange.role === RoleTypes.ADMIN || roleChange.role === RoleTypes.SUPER_ADMIN ? "This grants access to platform administration, including all tenants and source controls." : "Platform administration access will be adjusted immediately."
              }`
            : ""
        }
        confirmText="Change role"
        variant={roleChange?.role === RoleTypes.ADMIN || roleChange?.role === RoleTypes.SUPER_ADMIN ? "destructive" : "default"}
        isLoading={updateUser.isPending}
        onConfirm={() => roleChange && updateUser.mutate({ id: roleChange.user.id, data: { role: roleChange.role } }, { onSettled: () => setRoleChange(null) })}
      />

      <ConfirmationDialog
        isOpen={!!deactivating}
        onClose={() => setDeactivating(null)}
        title={`Deactivate ${userLabel(deactivating)}?`}
        description="The user will be signed out and unable to sign in until reactivated. Their data and memberships are kept."
        confirmText="Deactivate"
        variant="destructive"
        isLoading={updateUser.isPending}
        onConfirm={() => deactivating && updateUser.mutate({ id: deactivating.id, data: { is_active: false } }, { onSettled: () => setDeactivating(null) })}
      />

      <ConfirmationDialog
        isOpen={!!deletingUser}
        onClose={() => setDeletingUser(null)}
        title={`Permanently delete ${userLabel(deletingUser)}?`}
        description="This deletes the account, their notifications, AI conversations and uploaded files. Organizations where they are the only member are deleted entirely; in shared organizations their work is handed to another owner. This cannot be undone."
        confirmText="Delete permanently"
        variant="destructive"
        isLoading={deleteUser.isPending}
        onConfirm={() => deletingUser && deleteUser.mutate(deletingUser.id, { onSettled: () => setDeletingUser(null) })}
      />
    </AdminPageShell>
  );
};

export default AdminUsersPage;
