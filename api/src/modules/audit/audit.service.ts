import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { paginate, skipTake } from '@/shared/utils/pagination/pagination.utils';
import type { AuditQueryType } from './dto/audit-query.schema';

export const AuditActions = {
    LOGIN: 'auth.login',
    REGISTER: 'auth.register',
    ACCOUNT_DELETED: 'auth.account_deleted',
    ORG_CREATED: 'organization.created',
    ORG_UPDATED: 'organization.updated',
    MEMBER_INVITED: 'organization.member_invited',
    MEMBER_JOINED: 'organization.member_joined',
    MEMBER_ROLE_CHANGED: 'organization.member_role_changed',
    MEMBER_REMOVED: 'organization.member_removed',
    PROJECT_CREATED: 'project.created',
    PROJECT_UPDATED: 'project.updated',
    PROJECT_DELETED: 'project.deleted',
    FILTER_CHANGED: 'project.filter_changed',
    OPPORTUNITY_STATUS_CHANGED: 'opportunity.status_changed',
    OPPORTUNITY_ASSIGNED: 'opportunity.assigned',
    OPPORTUNITY_SAVED: 'opportunity.saved',
    CONSULTATION_SAVED: 'consultation.saved',
    BID_DECISION: 'opportunity.bid_decision',
    BID_ANALYSIS_CREATED: 'ai.bid_analysis',
    PRICE_RECOMMENDATION: 'ai.price_recommendation',
    PRICE_OVERRIDDEN: 'pricing.override',
    PROPOSAL_CREATED: 'proposal.created',
    PROPOSAL_VERSION_SAVED: 'proposal.version_saved',
    PROPOSAL_STATUS_CHANGED: 'proposal.status_changed',
    SOURCE_SYNC_TRIGGERED: 'admin.sync_triggered',
    SOURCE_UPDATED: 'admin.source_updated',
    USER_DELETED: 'admin.user_deleted',
    ORG_DELETED: 'admin.organization_deleted',
    AI_LIMITS_UPDATED: 'admin.ai_limits_updated',
    MCP_TOKENS_REVOKED: 'mcp.tokens_revoked',
    MCP_CLIENT_AUTHORIZED: 'mcp.client_authorized',
    MCP_ENTERPRISE_SIGN_IN: 'mcp.enterprise_sign_in',
    MCP_TRUSTED_ISSUER_UPDATED: 'mcp.trusted_issuer_updated',
    MCP_TRUSTED_ISSUER_REMOVED: 'mcp.trusted_issuer_removed',
} as const;

export interface AuditEntry {
    action: string;
    organizationId?: string | null;
    userId?: string | null;
    entityType?: string;
    entityId?: string;
    metadata?: Record<string, unknown>;
    ip?: string | null;
    userAgent?: string | null;
}

/** Append-only audit trail of important actions (spec §44). Writes never block the request. */
@Injectable()
export class AuditService {
    private readonly logger = new Logger(AuditService.name);

    constructor(private readonly prisma: PrismaService) {}

    log(entry: AuditEntry): void {
        setImmediate(async () => {
            try {
                await this.prisma.auditLog.create({
                    data: {
                        action: entry.action,
                        organization_id: entry.organizationId ?? null,
                        user_id: entry.userId ?? null,
                        entity_type: entry.entityType ?? null,
                        entity_id: entry.entityId ?? null,
                        metadata: (entry.metadata ?? {}) as Prisma.InputJsonValue,
                        ip_address: entry.ip ?? null,
                        user_agent: entry.userAgent?.slice(0, 300) ?? null,
                    },
                });
            } catch (error) {
                this.logger.warn(`Audit write failed (${entry.action}): ${error.message}`);
            }
        });
    }

    async findForOrganization(organizationId: string, query: AuditQueryType) {
        const where: Prisma.AuditLogWhereInput = {
            organization_id: organizationId,
            ...(query.action && { action: { startsWith: query.action } }),
            ...(query.entity_id && { entity_id: query.entity_id }),
            ...(query.user_id && { user_id: query.user_id }),
        };
        const [items, total] = await Promise.all([
            this.prisma.auditLog.findMany({
                where,
                orderBy: { created_at: 'desc' },
                ...skipTake(query.page, query.limit),
                include: { user: { select: { id: true, email: true, full_name: true } } },
            }),
            this.prisma.auditLog.count({ where }),
        ]);
        return paginate(items, total, query.page, query.limit);
    }
}
