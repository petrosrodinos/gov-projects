import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { useOrganizationStore } from "@/stores/organization";
import {
  acceptInvitation,
  createInvitation,
  createOrganization,
  getCurrentOrganization,
  getInvitations,
  getMembers,
  generateInvitationLink,
  getMyOrganizations,
  lookupInvitation,
  removeMember,
  resendInvitation,
  revokeInvitation,
  suggestOrganizationOffer,
  updateCurrentOrganization,
  updateMemberRole,
} from "../services/organizations.services";
import type { OrganizationProfileDto, OrganizationSummary, OrgRole } from "../interfaces/organizations.interfaces";

export const useGetMyOrganizations = (enabled = true) => useQuery({ queryKey: ["organizations"], queryFn: getMyOrganizations, enabled });

export const useGetCurrentOrganization = () => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["organization", orgId], queryFn: getCurrentOrganization, enabled: !!orgId });
};

export const useCreateOrganization = () => {
  const queryClient = useQueryClient();
  const setOrganization = useOrganizationStore((s) => s.setOrganization);
  return useMutation({
    mutationFn: createOrganization,
    onSuccess: (org) => {
      const role = org.role ?? "OWNER";
      setOrganization({ id: org.id, name: org.name, role });
      // Seed the memberships cache so the organization gate sees the new org immediately.
      queryClient.setQueryData<OrganizationSummary[]>(["organizations"], (old) => [
        ...(old ?? []).filter((o) => o.id !== org.id),
        { id: org.id, name: org.name, slug: org.slug, description: org.description, country_code: org.country_code, role, member_count: 1, project_count: 0 },
      ]);
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
      toast({ title: "Organization created", description: org.name, duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not create organization", description: error.message, variant: "error" }),
  });
};

export const useUpdateCurrentOrganization = () => {
  const queryClient = useQueryClient();
  const setOrganization = useOrganizationStore((s) => s.setOrganization);
  const role = useOrganizationStore((s) => s.role);
  return useMutation({
    mutationFn: (data: OrganizationProfileDto) => updateCurrentOrganization(data),
    onSuccess: (org) => {
      if (role) setOrganization({ id: org.id, name: org.name, role });
      queryClient.invalidateQueries({ queryKey: ["organization"] });
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
      toast({ title: "Organization profile saved", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not save profile", description: error.message, variant: "error" }),
  });
};

export const useGetMembers = () => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["members", orgId], queryFn: getMembers, enabled: !!orgId });
};

export const useUpdateMemberRole = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { userId: string; role: OrgRole }) => updateMemberRole(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["members"] });
      toast({ title: "Role updated", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not update role", description: error.message, variant: "error" }),
  });
};

export const useRemoveMember = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: removeMember,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["members"] });
      toast({ title: "Member removed", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not remove member", description: error.message, variant: "error" }),
  });
};

export const useGetInvitations = (enabled = true) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["invitations", orgId], queryFn: getInvitations, enabled: enabled && !!orgId });
};

export const useCreateInvitation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createInvitation,
    onSuccess: (inv) => {
      queryClient.invalidateQueries({ queryKey: ["invitations"] });
      if (inv.email_sent === false) toast({ title: "Invitation created, email not sent", description: "Copy the invitation link and share it with them directly.", variant: "error" });
      else toast({ title: "Invitation sent", description: inv.email, duration: 2500 });
    },
    onError: (error: Error) => toast({ title: "Could not send invitation", description: error.message, variant: "error" }),
  });
};

export const useResendInvitation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: resendInvitation,
    onSuccess: (inv) => {
      queryClient.invalidateQueries({ queryKey: ["invitations"] });
      if (inv.email_sent === false) toast({ title: "Email could not be sent", description: "Use “Copy link” to share the invitation manually.", variant: "error" });
      else toast({ title: "Invitation resent", description: `${inv.email}. Previous links no longer work.`, duration: 3000 });
    },
    onError: (error: Error) => toast({ title: "Could not resend invitation", description: error.message, variant: "error" }),
  });
};

/** Issues a fresh invitation link (previous links stop working) and copies it to the clipboard. */
export const useGenerateInvitationLink = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: generateInvitationLink,
    onSuccess: async (inv) => {
      queryClient.invalidateQueries({ queryKey: ["invitations"] });
      try {
        await navigator.clipboard.writeText(inv.accept_url ?? "");
        toast({ title: "Invitation link copied", description: "Previous links for this invitation no longer work.", duration: 3000 });
      } catch {
        toast({ title: "Invitation link", description: inv.accept_url, duration: 15000 });
      }
    },
    onError: (error: Error) => toast({ title: "Could not generate link", description: error.message, variant: "error" }),
  });
};

export const useRevokeInvitation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: revokeInvitation,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invitations"] });
      toast({ title: "Invitation revoked", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not revoke invitation", description: error.message, variant: "error" }),
  });
};

export const useLookupInvitation = (token: string) => useQuery({ queryKey: ["invitation-lookup", token], queryFn: () => lookupInvitation(token), enabled: !!token, retry: false });

/** For auth pages: reads the invitation token from the `?next=` redirect and resolves the invited email (locked in the form). */
export const useInvitationFromNext = (next: string | null) => {
  const token = next?.includes("token=") ? (new URLSearchParams(next.split("?")[1] ?? "").get("token") ?? "") : "";
  const { data } = useLookupInvitation(token);
  return { token: token || undefined, email: data?.email };
};

export const useAcceptInvitation = () => {
  const queryClient = useQueryClient();
  const setOrganization = useOrganizationStore((s) => s.setOrganization);
  return useMutation({
    mutationFn: acceptInvitation,
    onSuccess: (res) => {
      setOrganization({ id: res.organization_id, name: res.organization_name, role: res.role });
      queryClient.setQueryData<OrganizationSummary[]>(["organizations"], (old) => [
        ...(old ?? []).filter((o) => o.id !== res.organization_id),
        { id: res.organization_id, name: res.organization_name, slug: "", description: null, country_code: "GR", role: res.role, member_count: 0, project_count: 0 },
      ]);
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
      toast({ title: `Joined ${res.organization_name}`, duration: 2500 });
    },
    onError: (error: Error) => toast({ title: "Could not accept invitation", description: error.message, variant: "error" }),
  });
};

export const useSuggestOrganizationOffer = () =>
  useMutation({
    mutationFn: suggestOrganizationOffer,
    onError: (error: Error) => toast({ title: "AI suggestion failed", description: error.message, variant: "error" }),
  });
