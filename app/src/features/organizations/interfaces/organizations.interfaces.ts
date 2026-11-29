export const OrgRoles = { OWNER: "OWNER", ADMIN: "ADMIN", MEMBER: "MEMBER", VIEWER: "VIEWER" } as const;
export type OrgRole = (typeof OrgRoles)[keyof typeof OrgRoles];

export const ORG_ROLE_RANK: Record<OrgRole, number> = { VIEWER: 0, MEMBER: 1, ADMIN: 2, OWNER: 3 };
export const hasOrgRole = (role: OrgRole | null | undefined, minimum: OrgRole) => !!role && ORG_ROLE_RANK[role] >= ORG_ROLE_RANK[minimum];

export interface PreviousProject {
  title: string;
  client?: string;
  value?: number;
  year?: number;
  description?: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  country_code: string;
  vat_number: string | null;
  website: string | null;
  industries: string[];
  services: string[];
  products: string[];
  geographic_coverage: string[];
  cpv_codes: string[];
  keywords: string[];
  capabilities: string[];
  certifications: string[];
  previous_projects: PreviousProject[];
  employees_count: number | null;
  team_description: string | null;
  annual_turnover: number | null;
  relevant_experience: string | null;
  created_at: string;
  updated_at: string;
  role?: OrgRole;
  _count?: { memberships: number; projects: number };
}

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  country_code: string;
  role: OrgRole;
  member_count: number;
  project_count: number;
}

export type OrganizationProfileDto = Partial<Omit<Organization, "id" | "slug" | "created_at" | "updated_at" | "role" | "_count">> & { name?: string };

export interface Member {
  user_id: string;
  role: OrgRole;
  joined_at: string;
  id: string;
  email: string;
  full_name: string | null;
  last_login_at: string | null;
}

export interface Invitation {
  id: string;
  email: string;
  role: OrgRole;
  expires_at: string;
  created_at: string;
  accept_url?: string;
  /** Present on create/resend responses: whether the email was actually delivered to the provider. */
  email_sent?: boolean;
  invited_by?: { id: string; email: string; full_name: string | null };
}

export interface InvitationLookup {
  email: string;
  role: OrgRole;
  organization_name: string;
  expires_at: string;
}
