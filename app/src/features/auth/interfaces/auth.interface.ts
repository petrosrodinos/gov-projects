import type { OrgRole } from "@/features/organizations/interfaces/organizations.interfaces";
import type { Language } from "@/features/user/interfaces/user.interface";

export interface SignInUser {
  email: string;
  password: string;
}

export interface SignUpUser {
  email: string;
  password: string;
  full_name?: string;
  invitation_token?: string;
}

export interface CurrentUser {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  /** Preferred UI language and default language for AI generations. */
  language: Language;
  last_login_at: string | null;
  created_at: string;
  memberships: { role: OrgRole; organization_id: string; organization_name: string; organization_slug: string }[];
}

export interface UpdateProfileDto {
  full_name?: string;
  language?: Language;
  current_password?: string;
  new_password?: string;
}
