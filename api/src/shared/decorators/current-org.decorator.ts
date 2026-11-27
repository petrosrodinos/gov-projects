import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { OrgContext } from '../interfaces/org-context.interface';

/** Resolved organization context attached by OrgGuard: `{ id, role }` or a single field. */
export const CurrentOrg = createParamDecorator((field: keyof OrgContext | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const org: OrgContext | undefined = request.organization;
    return field ? org?.[field] : org;
});
