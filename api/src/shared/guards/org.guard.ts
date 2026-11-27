import { BadRequestException, CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { OrgRole } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { RedisService } from '@/core/databases/redis/redis.service';
import { ORG_ROLES_KEY } from '../decorators/org-roles.decorator';
import { ORG_ROLE_RANK } from '../interfaces/org-context.interface';

export const ORG_HEADER = 'x-organization-id';
const MEMBERSHIP_CACHE_TTL_SECONDS = 60;

export const membershipCacheKey = (userId: string, organizationId: string) => `membership:${userId}:${organizationId}`;

/**
 * Resolves the active organization from the `X-Organization-Id` header, verifies the
 * authenticated user is a member and enforces `@OrgRoles()` (minimum role).
 * Runs after JwtGuard. Every org-scoped query filters by `request.organization.id`,
 * which is what guarantees tenant isolation at the backend.
 */
@Injectable()
export class OrgGuard implements CanActivate {
    constructor(
        private readonly reflector: Reflector,
        private readonly prisma: PrismaService,
        private readonly redis: RedisService,
    ) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest();
        const organizationId = request.headers[ORG_HEADER];

        if (!organizationId || typeof organizationId !== 'string') {
            throw new BadRequestException({ message: 'Organization context required', code: 'organization_required' });
        }

        const role = await this.resolveRole(request.user.id, organizationId);
        if (!role) {
            throw new ForbiddenException({ message: 'You are not a member of this organization', code: 'not_a_member' });
        }

        const required = this.reflector.getAllAndOverride<OrgRole[]>(ORG_ROLES_KEY, [context.getHandler(), context.getClass()]);
        if (required?.length) {
            const minimum = Math.min(...required.map((r) => ORG_ROLE_RANK[r]));
            if (ORG_ROLE_RANK[role] < minimum) {
                throw new ForbiddenException({ message: 'Insufficient organization permissions', code: 'insufficient_role' });
            }
        }

        request.organization = { id: organizationId, role };
        return true;
    }

    private async resolveRole(userId: string, organizationId: string): Promise<OrgRole | null> {
        const key = membershipCacheKey(userId, organizationId);
        const cached = await this.redis.get<OrgRole | 'NONE'>(key);
        if (cached) return cached === 'NONE' ? null : cached;

        const membership = await this.prisma.membership.findUnique({
            where: { user_id_organization_id: { user_id: userId, organization_id: organizationId } },
            select: { role: true },
        });
        await this.redis.set(key, membership?.role ?? 'NONE', MEMBERSHIP_CACHE_TTL_SECONDS);
        return membership?.role ?? null;
    }
}
