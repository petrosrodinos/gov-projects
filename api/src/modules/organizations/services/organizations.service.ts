import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { OrgRole, Prisma } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { RedisService } from '@/core/databases/redis/redis.service';
import { membershipCacheKey } from '@/shared/guards/org.guard';
import { OrgContext, hasOrgRole } from '@/shared/interfaces/org-context.interface';
import { slugify } from '@/shared/utils/text/text.utils';
import { AuditActions, AuditService } from '@/modules/audit/audit.service';
import { CreateOrganizationDto } from '../dto/create-organization.dto';
import { UpdateOrganizationDto } from '../dto/update-organization.dto';

const MEMBER_USER_SELECT = { id: true, email: true, full_name: true, last_login_at: true } as const;

@Injectable()
export class OrganizationsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly redis: RedisService,
        private readonly audit: AuditService,
    ) {}

    /** Keeps only CPV codes that exist in the reference table (AI output is never trusted blindly), with their labels. */
    async validCpvCodes(codes: string[]): Promise<{ code: string; label: string }[]> {
        const digits = [...new Set(codes.map((c) => c.replace(/\D/g, '').slice(0, 8).padEnd(8, '0')).filter((d) => d.length === 8 && d !== '00000000'))];
        if (!digits.length) return [];
        const rows = await this.prisma.cpv.findMany({ where: { digits: { in: digits } }, select: { code: true, digits: true, description_en: true, description_el: true } });
        const byDigits = new Map(rows.map((r) => [r.digits, r]));
        return digits.flatMap((d) => {
            const r = byDigits.get(d);
            return r ? [{ code: r.code, label: r.description_en ?? r.description_el }] : [];
        });
    }

    async listForUser(userId: string) {
        const memberships = await this.prisma.membership.findMany({
            where: { user_id: userId },
            include: { organization: { select: { id: true, name: true, slug: true, description: true, country_code: true, created_at: true, _count: { select: { memberships: true, projects: true } } } } },
            orderBy: { created_at: 'asc' },
        });
        return memberships.map((m) => ({ ...m.organization, role: m.role, member_count: m.organization._count.memberships, project_count: m.organization._count.projects, _count: undefined }));
    }

    async create(userId: string, dto: CreateOrganizationDto) {
        const slug = await this.uniqueSlug(dto.name);
        const org = await this.prisma.$transaction(async (tx) => {
            const created = await tx.organization.create({ data: { ...this.toData(dto), name: dto.name.trim(), slug } });
            await tx.membership.create({ data: { user_id: userId, organization_id: created.id, role: OrgRole.OWNER } });
            return created;
        });
        await this.redis.del(membershipCacheKey(userId, org.id));
        this.audit.log({ action: AuditActions.ORG_CREATED, organizationId: org.id, userId, entityType: 'organization', entityId: org.id });
        return { ...org, role: OrgRole.OWNER };
    }

    async get(org: OrgContext) {
        const organization = await this.prisma.organization.findUnique({
            where: { id: org.id },
            include: { _count: { select: { memberships: true, projects: true } } },
        });
        if (!organization) throw new NotFoundException('Organization not found');
        return { ...organization, role: org.role };
    }

    async update(org: OrgContext, userId: string, dto: UpdateOrganizationDto) {
        const updated = await this.prisma.organization.update({ where: { id: org.id }, data: this.toData(dto) });
        this.audit.log({ action: AuditActions.ORG_UPDATED, organizationId: org.id, userId, entityType: 'organization', entityId: org.id, metadata: { fields: Object.keys(dto) } });
        return updated;
    }

    async members(orgId: string) {
        const members = await this.prisma.membership.findMany({
            where: { organization_id: orgId },
            include: { user: { select: MEMBER_USER_SELECT } },
            orderBy: [{ role: 'asc' }, { created_at: 'asc' }],
        });
        return members.map((m) => ({ user_id: m.user_id, role: m.role, joined_at: m.created_at, ...m.user }));
    }

    async updateMemberRole(org: OrgContext, actorId: string, targetUserId: string, role: OrgRole) {
        const membership = await this.getMembership(org.id, targetUserId);
        const touchesOwner = role === OrgRole.OWNER || membership.role === OrgRole.OWNER;
        if (touchesOwner && !hasOrgRole(org.role, OrgRole.OWNER)) throw new ForbiddenException('Only owners can grant or revoke ownership');
        if (membership.role === OrgRole.OWNER && role !== OrgRole.OWNER) await this.assertNotLastOwner(org.id);

        const updated = await this.prisma.membership.update({ where: { id: membership.id }, data: { role } });
        await this.redis.del(membershipCacheKey(targetUserId, org.id));
        this.audit.log({ action: AuditActions.MEMBER_ROLE_CHANGED, organizationId: org.id, userId: actorId, entityType: 'user', entityId: targetUserId, metadata: { from: membership.role, to: role } });
        return updated;
    }

    async removeMember(org: OrgContext, actorId: string, targetUserId: string) {
        const self = actorId === targetUserId;
        if (!self && !hasOrgRole(org.role, OrgRole.ADMIN)) throw new ForbiddenException('Insufficient organization permissions');
        const membership = await this.getMembership(org.id, targetUserId);
        if (membership.role === OrgRole.OWNER) {
            if (self) throw new ForbiddenException('Owners cannot leave the organization. Transfer ownership first.');
            if (!hasOrgRole(org.role, OrgRole.OWNER)) throw new ForbiddenException('Only owners can remove owners');
            await this.assertNotLastOwner(org.id);
        }
        await this.prisma.$transaction([
            this.prisma.opportunityTracking.updateMany({ where: { organization_id: org.id, assignee_id: targetUserId }, data: { assignee_id: null } }),
            this.prisma.task.updateMany({ where: { organization_id: org.id, owner_id: targetUserId }, data: { owner_id: null } }),
            this.prisma.membership.delete({ where: { id: membership.id } }),
        ]);
        await this.redis.del(membershipCacheKey(targetUserId, org.id));
        this.audit.log({ action: AuditActions.MEMBER_REMOVED, organizationId: org.id, userId: actorId, entityType: 'user', entityId: targetUserId });
        return { success: true };
    }

    /** Verifies a user belongs to the organization (used before assigning work). */
    async assertMember(orgId: string, userId: string) {
        const membership = await this.prisma.membership.findUnique({ where: { user_id_organization_id: { user_id: userId, organization_id: orgId } } });
        if (!membership) throw new BadRequestException('User is not a member of this organization');
        return membership;
    }

    private async getMembership(orgId: string, userId: string) {
        const membership = await this.prisma.membership.findUnique({ where: { user_id_organization_id: { user_id: userId, organization_id: orgId } } });
        if (!membership) throw new NotFoundException('Member not found');
        return membership;
    }

    private async assertNotLastOwner(orgId: string) {
        const owners = await this.prisma.membership.count({ where: { organization_id: orgId, role: OrgRole.OWNER } });
        if (owners <= 1) throw new ConflictException('An organization must keep at least one owner');
    }

    private async uniqueSlug(name: string): Promise<string> {
        const base = slugify(name);
        for (let i = 0; i < 20; i++) {
            const candidate = i === 0 ? base : `${base}-${Math.random().toString(36).slice(2, 6)}`;
            if (!(await this.prisma.organization.findUnique({ where: { slug: candidate }, select: { id: true } }))) return candidate;
        }
        return `${base}-${Date.now().toString(36)}`;
    }

    private toData(dto: UpdateOrganizationDto): Prisma.OrganizationUpdateInput & Prisma.OrganizationCreateInput {
        const clean = (list?: string[]) => (list ? Array.from(new Set(list.map((s) => s.trim()).filter(Boolean))) : undefined);
        return {
            name: dto.name?.trim(),
            description: dto.description,
            country_code: dto.country_code?.toUpperCase(),
            vat_number: dto.vat_number,
            website: dto.website,
            industries: clean(dto.industries),
            services: clean(dto.services),
            products: clean(dto.products),
            geographic_coverage: clean(dto.geographic_coverage),
            cpv_codes: clean(dto.cpv_codes),
            keywords: clean(dto.keywords),
            capabilities: clean(dto.capabilities),
            certifications: clean(dto.certifications),
            previous_projects: dto.previous_projects as unknown as Prisma.InputJsonValue,
            employees_count: dto.employees_count,
            team_description: dto.team_description,
            annual_turnover: dto.annual_turnover,
            relevant_experience: dto.relevant_experience,
        } as Prisma.OrganizationUpdateInput & Prisma.OrganizationCreateInput;
    }
}
