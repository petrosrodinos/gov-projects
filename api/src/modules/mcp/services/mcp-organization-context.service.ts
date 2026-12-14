import { Injectable } from '@nestjs/common';
import type { OrgRole } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { RedisService } from '@/core/databases/redis/redis.service';
import type { McpAuthContext } from '../interfaces/mcp.interface';
import { MCP_ACTIVE_ORGANIZATION_TTL_SECONDS, mcpActiveOrganizationKey } from '../mcp.constants';

export interface McpOrganization {
    id: string;
    name: string;
    slug: string;
    role: OrgRole;
}

export type ActiveOrganizationSource = 'selected' | 'connection_header' | 'first_membership';

/**
 * Which organization organization-scoped MCP tools act in. The user can switch it from the MCP
 * client (set_active_organization); the choice is remembered per user and per connected client.
 * Resolution: explicit `organization_id` argument > selected organization > X-Organization-Id
 * header of the connection > the user's first organization.
 */
@Injectable()
export class McpOrganizationContextService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly redis: RedisService,
    ) {}

    /** The user's organizations; only the permitted one for connections limited to one organization. */
    async memberships(userId: string, restrictedOrganizationId?: string): Promise<McpOrganization[]> {
        const rows = await this.prisma.membership.findMany({
            where: { user_id: userId, ...(restrictedOrganizationId ? { organization_id: restrictedOrganizationId } : {}) },
            orderBy: { created_at: 'asc' },
            select: { role: true, organization: { select: { id: true, name: true, slug: true } } },
        });
        return rows.map((m) => ({ ...m.organization, role: m.role }));
    }

    async active(auth: McpAuthContext): Promise<{ organization: McpOrganization | null; source: ActiveOrganizationSource | null; organizations: McpOrganization[] }> {
        const organizations = await this.memberships(auth.userId, auth.restrictedOrganizationId);
        const selectedId = await this.redis.get<string>(this.key(auth));
        const selected = organizations.find((o) => o.id === selectedId);
        if (selected) return { organization: selected, source: 'selected', organizations };
        const fromHeader = organizations.find((o) => o.id === auth.defaultOrganizationId);
        if (fromHeader) return { organization: fromHeader, source: 'connection_header', organizations };
        return { organization: organizations[0] ?? null, source: organizations[0] ? 'first_membership' : null, organizations };
    }

    /** Organization id for one tool call. */
    async resolve(auth: McpAuthContext, explicitId?: string): Promise<string | undefined> {
        if (explicitId) return explicitId;
        return (await this.active(auth)).organization?.id;
    }

    /** Selects the active organization by id, slug or (partial, case-insensitive) name. */
    async select(auth: McpAuthContext, reference: string): Promise<{ organization: McpOrganization } | { error: string; organizations: McpOrganization[] }> {
        const organizations = await this.memberships(auth.userId, auth.restrictedOrganizationId);
        const ref = reference.trim().toLowerCase();
        const exact = organizations.filter((o) => o.id.toLowerCase() === ref || o.slug.toLowerCase() === ref || o.name.toLowerCase() === ref);
        const matches = exact.length ? exact : organizations.filter((o) => o.name.toLowerCase().includes(ref) || o.slug.toLowerCase().includes(ref));

        if (matches.length !== 1) {
            return {
                error: matches.length ? `"${reference}" matches several of your organizations; use the exact name or id.` : `You are not a member of an organization matching "${reference}".`,
                organizations: matches.length ? matches : organizations,
            };
        }
        await this.redis.set(this.key(auth), matches[0].id, MCP_ACTIVE_ORGANIZATION_TTL_SECONDS);
        return { organization: matches[0] };
    }

    private key(auth: McpAuthContext): string {
        return mcpActiveOrganizationKey(auth.userId, auth.clientKey ?? 'default');
    }
}
