import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { OrgRole } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { RedisService } from '@/core/databases/redis/redis.service';
import { membershipCacheKey } from '@/shared/guards/org.guard';
import { OrgContext, hasOrgRole } from '@/shared/interfaces/org-context.interface';
import { sha256 } from '@/shared/utils/text/hash.utils';
import { AuditActions, AuditService } from '@/modules/audit/audit.service';
import { PlatformMailerService } from '@/modules/internal/mailer/platform-mailer.service';
import { CreateInvitationDto } from '../dto/member.dto';

const INVITATION_TTL_MS = 7 * 24 * 3600 * 1000;

@Injectable()
export class InvitationsService {
    private readonly logger = new Logger(InvitationsService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly redis: RedisService,
        private readonly audit: AuditService,
        private readonly mailer: PlatformMailerService,
    ) {}

    async list(orgId: string) {
        return this.prisma.invitation.findMany({
            where: { organization_id: orgId, accepted_at: null, revoked_at: null, expires_at: { gt: new Date() } },
            select: { id: true, email: true, role: true, expires_at: true, created_at: true, invited_by: { select: { id: true, email: true, full_name: true } } },
            orderBy: { created_at: 'desc' },
        });
    }

    async create(org: OrgContext, inviterId: string, dto: CreateInvitationDto) {
        const email = dto.email.trim().toLowerCase();
        if (dto.role === OrgRole.OWNER && !hasOrgRole(org.role, OrgRole.OWNER)) throw new ForbiddenException('Only owners can invite owners');

        const existingMember = await this.prisma.membership.findFirst({ where: { organization_id: org.id, user: { email } } });
        if (existingMember) throw new ConflictException('This user is already a member');

        await this.prisma.invitation.updateMany({ where: { organization_id: org.id, email, accepted_at: null, revoked_at: null }, data: { revoked_at: new Date() } });

        const token = randomBytes(32).toString('hex');
        const invitation = await this.prisma.invitation.create({
            data: { organization_id: org.id, email, role: dto.role, token_hash: sha256(token), invited_by_id: inviterId, expires_at: new Date(Date.now() + INVITATION_TTL_MS) },
            include: { organization: { select: { name: true } }, invited_by: { select: { full_name: true, email: true } } },
        });

        const acceptUrl = this.mailer.url(`/invitations/accept?token=${token}`);
        setImmediate(async () => {
            try {
                await this.mailer.send({
                    to: email,
                    subject: `You're invited to join ${invitation.organization.name}`,
                    title: `Join ${invitation.organization.name}`,
                    intro: `${invitation.invited_by.full_name ?? invitation.invited_by.email} invited you to collaborate on public procurement opportunities as ${dto.role.toLowerCase()}. The invitation expires in 7 days.`,
                    ctaUrl: acceptUrl,
                    ctaLabel: 'Accept invitation',
                });
            } catch (error) {
                this.logger.warn(`Invitation email failed: ${error.message}`);
            }
        });

        this.audit.log({ action: AuditActions.MEMBER_INVITED, organizationId: org.id, userId: inviterId, entityType: 'invitation', entityId: invitation.id, metadata: { email, role: dto.role } });
        // The link is returned so admins can share it manually when email delivery is not configured.
        return { id: invitation.id, email, role: invitation.role, expires_at: invitation.expires_at, accept_url: acceptUrl };
    }

    async revoke(orgId: string, invitationId: string) {
        const invitation = await this.prisma.invitation.findFirst({ where: { id: invitationId, organization_id: orgId } });
        if (!invitation) throw new NotFoundException('Invitation not found');
        await this.prisma.invitation.update({ where: { id: invitationId }, data: { revoked_at: new Date() } });
        return { success: true };
    }

    async lookup(token: string) {
        const invitation = await this.findValid(token);
        return { email: invitation.email, role: invitation.role, organization_name: invitation.organization.name, expires_at: invitation.expires_at };
    }

    async accept(userId: string, token: string) {
        const invitation = await this.findValid(token);
        const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
        if (!user || user.email.toLowerCase() !== invitation.email) throw new ForbiddenException('This invitation was sent to a different email address');

        await this.prisma.$transaction([
            this.prisma.membership.upsert({
                where: { user_id_organization_id: { user_id: userId, organization_id: invitation.organization_id } },
                create: { user_id: userId, organization_id: invitation.organization_id, role: invitation.role },
                update: {},
            }),
            this.prisma.invitation.update({ where: { id: invitation.id }, data: { accepted_at: new Date() } }),
        ]);
        await this.redis.del(membershipCacheKey(userId, invitation.organization_id));
        this.audit.log({ action: AuditActions.MEMBER_JOINED, organizationId: invitation.organization_id, userId, entityType: 'invitation', entityId: invitation.id });
        return { organization_id: invitation.organization_id, organization_name: invitation.organization.name, role: invitation.role };
    }

    private async findValid(token: string) {
        const invitation = await this.prisma.invitation.findUnique({ where: { token_hash: sha256(token) }, include: { organization: { select: { name: true } } } });
        if (!invitation || invitation.revoked_at || invitation.accepted_at || invitation.expires_at < new Date()) {
            throw new BadRequestException('This invitation is invalid or has expired');
        }
        return invitation;
    }
}
