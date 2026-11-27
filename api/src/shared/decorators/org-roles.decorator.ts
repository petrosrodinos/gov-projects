import { SetMetadata } from '@nestjs/common';
import { OrgRole } from 'generated/prisma';

export const ORG_ROLES_KEY = 'org_roles';

/** Minimum organization role allowed to call the endpoint (enforced by OrgGuard). */
export const OrgRoles = (...roles: OrgRole[]) => SetMetadata(ORG_ROLES_KEY, roles);
