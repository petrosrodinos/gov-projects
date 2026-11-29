import { useState, type FC } from "react";
import { useNavigate } from "react-router-dom";
import { Link2, LogOut, MailPlus, Send, UserMinus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/ui/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import { useGenerateInvitationLink, useGetInvitations, useGetMembers, useRemoveMember, useResendInvitation, useRevokeInvitation, useUpdateMemberRole } from "@/features/organizations/hooks/use-organizations";
import { hasOrgRole, type Invitation, type Member, type OrgRole } from "@/features/organizations/interfaces/organizations.interfaces";
import { useGetMe } from "@/features/auth/hooks/use-auth";
import { useOrganizationStore } from "@/stores/organization";
import { OrgRoleFormOptions } from "@/config/constants/dropdowns/users/org-role-form.options";
import { getDropdownOptionLabel } from "@/lib/dropdown-option-label.utils";
import { formatDate, formatRelative, initials } from "@/lib/format";
import { Routes } from "@/routes/routes";
import { OrganizationNav } from "../../components/organization-nav";
import { InviteMemberDialog } from "../../components/invite-member-dialog";

const OrganizationMembersPage: FC = () => {
  const navigate = useNavigate();
  const role = useOrganizationStore((s) => s.role);
  const orgName = useOrganizationStore((s) => s.organizationName);
  const setOrganization = useOrganizationStore((s) => s.setOrganization);
  const isAdmin = hasOrgRole(role, "ADMIN");
  const isOwner = hasOrgRole(role, "OWNER");
  const { data: me } = useGetMe();
  const { data: members, isPending, isError, error, refetch } = useGetMembers();
  const { data: invitations, isPending: invitationsPending } = useGetInvitations(isAdmin);
  const updateRole = useUpdateMemberRole();
  const removeMember = useRemoveMember();
  const revokeInvitation = useRevokeInvitation();
  const resendInvitation = useResendInvitation();
  const generateLink = useGenerateInvitationLink();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [removing, setRemoving] = useState<Member | null>(null);
  const [revoking, setRevoking] = useState<Invitation | null>(null);

  const removingSelf = !!removing && removing.user_id === me?.id;
  // Owners can only be changed by owners; never offer OWNER to non-owners.
  const canChangeRole = (m: Member) => isAdmin && (isOwner || m.role !== "OWNER");
  // Owners cannot leave; members can leave; admins can remove others (owners only by owners).
  const canRemove = (m: Member) => (m.user_id === me?.id ? m.role !== "OWNER" : isAdmin && (isOwner || m.role !== "OWNER"));
  const roleOptions = OrgRoleFormOptions.filter((r) => r.id !== "OWNER" || isOwner);

  const memberName = (m: Member) => m.full_name ?? m.email;

  return (
    <PageContainer className="max-w-6xl">
      <PageHeader
        title="Members"
        overline={orgName ?? "Organization"}
        description="People with access to this organization and what they can do."
        actions={
          isAdmin && (
            <Button onClick={() => setInviteOpen(true)}>
              <MailPlus /> Invite member
            </Button>
          )
        }
      />
      <OrganizationNav />

      <section className="rounded-lg border border-border bg-card">
        <header className="border-b border-border px-5 py-4">
          <h2 className="text-card-title">
            Members {members && <span className="font-normal tabular-nums text-muted-foreground">({members.length})</span>}
          </h2>
        </header>
        {isPending ? (
          <TableSkeleton rows={4} className="p-4" />
        ) : isError ? (
          <EmptyState icon={Users} title="Could not load members" description={error.message} action={<Button variant="outline" onClick={() => refetch()}>Try again</Button>} />
        ) : (
          <div className="overflow-x-auto">
            <Table className="min-w-[760px]">
              <TableHeader className="bg-surface-soft">
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead>Last sign-in</TableHead>
                  <TableHead className="w-28">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((m) => {
                  const self = m.user_id === me?.id;
                  return (
                    <TableRow key={m.user_id}>
                      <TableCell>
                        <div className="flex min-w-0 items-center gap-3">
                          <Avatar className="size-8">
                            <AvatarFallback className="bg-primary-soft text-xs font-semibold text-primary">{initials(memberName(m))}</AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="truncate font-medium">
                              {m.full_name ?? <span className="italic text-muted-foreground">No name</span>}
                              {self && <span className="ml-1.5 text-caption font-normal text-muted-foreground">(you)</span>}
                            </p>
                            <p className="truncate text-caption text-muted-foreground">{m.email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {canChangeRole(m) ? (
                          <Select value={m.role} onValueChange={(r) => updateRole.mutate({ userId: m.user_id, role: r as OrgRole })} disabled={updateRole.isPending && updateRole.variables?.userId === m.user_id}>
                            <SelectTrigger className="h-8 w-[130px] text-[13px]" aria-label={`Role of ${memberName(m)}`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {roleOptions.map((r) => (
                                <SelectItem key={r.id} value={r.id}>
                                  {r.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <span className="text-[13px] font-medium">{getDropdownOptionLabel(OrgRoleFormOptions, m.role)}</span>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums text-[13px]">{formatDate(m.joined_at)}</TableCell>
                      <TableCell className="whitespace-nowrap text-[13px] text-muted-foreground">{m.last_login_at ? formatRelative(m.last_login_at) : "Never"}</TableCell>
                      <TableCell className="text-right">
                        {canRemove(m) && (
                          <Button variant="ghost" size="sm" onClick={() => setRemoving(m)} className="text-muted-foreground hover:text-danger">
                            {self ? <LogOut /> : <UserMinus />} {self ? "Leave" : "Remove"}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      {isAdmin && (
        <section className="rounded-lg border border-border bg-card">
          <header className="border-b border-border px-5 py-4">
            <h2 className="text-card-title">Pending invitations</h2>
            <p className="text-[13px] text-muted-foreground">Invitations expire automatically. Revoke one to invalidate its link.</p>
          </header>
          {invitationsPending ? (
            <TableSkeleton rows={2} className="p-4" />
          ) : !invitations?.length ? (
            <EmptyState icon={MailPlus} title="No pending invitations" description="Invite teammates to collaborate on projects and bids." className="py-8" />
          ) : (
            <div className="overflow-x-auto">
              <Table className="min-w-[760px]">
                <TableHeader className="bg-surface-soft">
                  <TableRow>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Invited by</TableHead>
                    <TableHead>Expires</TableHead>
                    <TableHead className="w-64">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invitations.map((inv) => (
                    <TableRow key={inv.id}>
                      <TableCell className="font-medium">{inv.email}</TableCell>
                      <TableCell className="text-[13px]">{getDropdownOptionLabel(OrgRoleFormOptions, inv.role)}</TableCell>
                      <TableCell className="text-[13px] text-muted-foreground">{inv.invited_by?.full_name ?? inv.invited_by?.email ?? "—"}</TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums text-[13px]">{formatDate(inv.expires_at)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => resendInvitation.mutate(inv.id)} disabled={resendInvitation.isPending && resendInvitation.variables === inv.id}>
                            <Send /> Resend
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => generateLink.mutate(inv.id)} disabled={generateLink.isPending && generateLink.variables === inv.id}>
                            <Link2 /> Copy link
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setRevoking(inv)} className="text-muted-foreground hover:text-danger">
                            Revoke
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </section>
      )}

      <InviteMemberDialog open={inviteOpen} onClose={() => setInviteOpen(false)} myRole={role} />
      <ConfirmationDialog
        isOpen={!!removing}
        onClose={() => setRemoving(null)}
        title={removingSelf ? `Leave ${orgName ?? "this organization"}?` : `Remove ${removing ? memberName(removing) : "member"}?`}
        description={removingSelf ? "You will lose access to its projects, opportunities and proposals until someone invites you again." : "They will immediately lose access to this organization. Their past activity stays in the audit log."}
        confirmText={removingSelf ? "Leave organization" : "Remove member"}
        variant="destructive"
        isLoading={removeMember.isPending}
        onConfirm={() =>
          removing &&
          removeMember.mutate(removing.user_id, {
            onSuccess: () => {
              setRemoving(null);
              if (removingSelf) {
                setOrganization(null);
                navigate(Routes.root);
              }
            },
          })
        }
      />
      <ConfirmationDialog
        isOpen={!!revoking}
        onClose={() => setRevoking(null)}
        title="Revoke invitation?"
        description={`The invitation link sent to ${revoking?.email ?? ""} will stop working.`}
        confirmText="Revoke"
        variant="destructive"
        isLoading={revokeInvitation.isPending}
        onConfirm={() => revoking && revokeInvitation.mutate(revoking.id, { onSuccess: () => setRevoking(null) })}
      />
    </PageContainer>
  );
};

export default OrganizationMembersPage;
