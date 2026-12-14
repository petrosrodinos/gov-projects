import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { AuditActions, AuditService } from '@/modules/audit/audit.service';
import { McpEnterpriseAuthService } from '../oauth/mcp-enterprise-auth.service';
import { mcpResourceUrl, oauthIssuer } from '../utils/mcp-oauth.utils';

export interface McpEnterpriseAuthSettings {
    issuer: string | null;
    /** What to enter as "Tenant ID" in the identity provider (optional there). */
    tenant_id: string;
    authorization_server: string;
    mcp_url: string;
    updated_at: Date | null;
}

/**
 * The identity provider an organization trusts for MCP Enterprise Managed Authorization. Members
 * of the organization signed in to that provider (e.g. a Claude organization) can connect their
 * assistant without a separate sign-in; that access is limited to this organization.
 */
@Injectable()
export class McpTrustedIssuerService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly audit: AuditService,
        private readonly enterpriseAuth: McpEnterpriseAuthService,
    ) {}

    async get(organizationId: string): Promise<McpEnterpriseAuthSettings> {
        const row = await this.prisma.mcpTrustedIssuer.findUnique({ where: { organization_id: organizationId } });
        return {
            issuer: row?.issuer ?? null,
            tenant_id: organizationId,
            authorization_server: oauthIssuer(),
            mcp_url: mcpResourceUrl(),
            updated_at: row?.updated_at ?? null,
        };
    }

    async set(organizationId: string, userId: string, rawIssuer: string): Promise<McpEnterpriseAuthSettings> {
        const issuer = normalizeIssuer(rawIssuer);
        try {
            await this.prisma.mcpTrustedIssuer.upsert({
                where: { organization_id: organizationId },
                create: { organization_id: organizationId, issuer, created_by_id: userId },
                update: { issuer, created_by_id: userId },
            });
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
                throw new ConflictException({ error: 'issuer_in_use', message: 'Another organization already trusts this issuer. Each issuer can be trusted by one organization.' });
            }
            throw error;
        }
        await this.enterpriseAuth.forgetTrustCache(organizationId);
        this.audit.log({ action: AuditActions.MCP_TRUSTED_ISSUER_UPDATED, organizationId, userId, entityType: 'mcp_trusted_issuer', metadata: { issuer } });
        return this.get(organizationId);
    }

    async remove(organizationId: string, userId: string): Promise<McpEnterpriseAuthSettings> {
        const { count } = await this.prisma.mcpTrustedIssuer.deleteMany({ where: { organization_id: organizationId } });
        await this.enterpriseAuth.forgetTrustCache(organizationId);
        if (count) this.audit.log({ action: AuditActions.MCP_TRUSTED_ISSUER_REMOVED, organizationId, userId, entityType: 'mcp_trusted_issuer' });
        return this.get(organizationId);
    }
}

/** Issuers are compared as exact strings, so only surrounding whitespace is removed; query and fragment are refused. */
const normalizeIssuer = (value: string): string => {
    const issuer = value.trim();
    const url = new URL(issuer);
    if (url.protocol !== 'https:' || url.search || url.hash || url.username || url.password) {
        throw new BadRequestException('The issuer must be an https URL without query, fragment or credentials.');
    }
    return issuer;
};
