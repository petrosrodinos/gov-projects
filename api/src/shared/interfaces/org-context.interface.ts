import type { OrgRole } from 'generated/prisma';

export interface OrgContext {
    id: string;
    role: OrgRole;
}

export interface AuthUser {
    id: string;
    role: string;
}

/** Organization roles ordered by privilege (higher = more privileged). */
export const ORG_ROLE_RANK: Record<OrgRole, number> = {
    VIEWER: 0,
    MEMBER: 1,
    ADMIN: 2,
    OWNER: 3,
};

export const hasOrgRole = (role: OrgRole, minimum: OrgRole): boolean => ORG_ROLE_RANK[role] >= ORG_ROLE_RANK[minimum];
