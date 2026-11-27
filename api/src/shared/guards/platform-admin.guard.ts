import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { AuthRole } from 'generated/prisma';

/** Allows platform administrators only (ADMIN / SUPER_ADMIN). */
@Injectable()
export class PlatformAdminGuard implements CanActivate {
    canActivate(context: ExecutionContext): boolean {
        const { user } = context.switchToHttp().getRequest();
        if (user?.role === AuthRole.ADMIN || user?.role === AuthRole.SUPER_ADMIN) return true;
        throw new ForbiddenException({ message: 'Platform administrator access required', code: 'admin_required' });
    }
}
