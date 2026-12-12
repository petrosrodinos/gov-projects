import axiosInstance, { apiErrorMessage } from "@/config/api/axios";
import { ApiRoutes } from "@/config/api/routes";
import type { Invitation, InvitationLookup, Member, Organization, OrganizationProfileDto, OrganizationSummary, OrgRole } from "../interfaces/organizations.interfaces";
import type { Language } from "@/features/user/interfaces/user.interface";

export const getMyOrganizations = async (): Promise<OrganizationSummary[]> => {
  try {
    return (await axiosInstance.get(ApiRoutes.organizations.prefix)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load organizations."));
  }
};

export const createOrganization = async (data: OrganizationProfileDto & { name: string }): Promise<Organization> => {
  try {
    return (await axiosInstance.post(ApiRoutes.organizations.prefix, data)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to create organization."));
  }
};

export interface OfferSuggestion {
  industries: string[];
  services: string[];
  products: string[];
  keywords: string[];
  capabilities: string[];
  cpv_codes: string[];
  cpv_labels: Record<string, string>;
}

export const suggestOrganizationOffer = async (data: { name: string; description: string; website?: string; language: Language }): Promise<OfferSuggestion> => {
  try {
    return (await axiosInstance.post(ApiRoutes.organizations.suggestOffer, data)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Could not generate suggestions."));
  }
};

export const getCurrentOrganization = async (): Promise<Organization> => {
  try {
    return (await axiosInstance.get(ApiRoutes.organizations.current)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load organization."));
  }
};

export const updateCurrentOrganization = async (data: OrganizationProfileDto): Promise<Organization> => {
  try {
    return (await axiosInstance.patch(ApiRoutes.organizations.current, data)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to update organization."));
  }
};

export const getMembers = async (): Promise<Member[]> => {
  try {
    return (await axiosInstance.get(ApiRoutes.organizations.members)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load members."));
  }
};

export const updateMemberRole = async ({ userId, role }: { userId: string; role: OrgRole }) => {
  try {
    return (await axiosInstance.patch(ApiRoutes.organizations.member(userId), { role })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to update member role."));
  }
};

export const removeMember = async (userId: string) => {
  try {
    return (await axiosInstance.delete(ApiRoutes.organizations.member(userId))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to remove member."));
  }
};

export const getInvitations = async (): Promise<Invitation[]> => {
  try {
    return (await axiosInstance.get(ApiRoutes.organizations.invitations)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load invitations."));
  }
};

export const createInvitation = async (data: { email: string; role: OrgRole }): Promise<Invitation> => {
  try {
    return (await axiosInstance.post(ApiRoutes.organizations.invitations, data)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to send invitation."));
  }
};

export const resendInvitation = async (id: string): Promise<Invitation> => {
  try {
    return (await axiosInstance.post(ApiRoutes.organizations.invitationResend(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to resend invitation."));
  }
};

export const generateInvitationLink = async (id: string): Promise<Invitation> => {
  try {
    return (await axiosInstance.post(ApiRoutes.organizations.invitationLink(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to generate invitation link."));
  }
};

export const revokeInvitation = async (id: string) => {
  try {
    return (await axiosInstance.delete(ApiRoutes.organizations.invitation(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to revoke invitation."));
  }
};

export const lookupInvitation = async (token: string): Promise<InvitationLookup> => {
  try {
    return (await axiosInstance.get(ApiRoutes.invitations.lookup, { params: { token } })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "This invitation is invalid or has expired."));
  }
};

export const acceptInvitation = async (token: string): Promise<{ organization_id: string; organization_name: string; role: OrgRole }> => {
  try {
    return (await axiosInstance.post(ApiRoutes.invitations.accept, { token })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to accept invitation."));
  }
};
