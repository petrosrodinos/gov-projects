import { OrgRoles, type OrgRole } from "@/features/organizations/interfaces/organizations.interfaces";

export const OrgRoleFormOptions: { id: OrgRole; label: string }[] = [
  { id: OrgRoles.OWNER, label: "Owner" },
  { id: OrgRoles.ADMIN, label: "Admin" },
  { id: OrgRoles.MEMBER, label: "Member" },
  { id: OrgRoles.VIEWER, label: "Viewer" },
];

export const OrgRoleDescriptionOptions: Record<OrgRole, string> = {
  OWNER: "Full control including ownership and organization deletion",
  ADMIN: "Manage members, organization profile and settings",
  MEMBER: "Create projects, track opportunities and run AI analyses",
  VIEWER: "Read-only access",
};

export const PlatformRoleFormOptions: { id: string; label: string }[] = [
  { id: "USER", label: "User" },
  { id: "SUPPORT", label: "Support" },
  { id: "ADMIN", label: "Platform admin" },
  { id: "SUPER_ADMIN", label: "Super admin" },
];
