import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { OrgRole } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { GcsService } from '@/integrations/storage/gcs/services/gcs.service';
import { RedisService } from '@/core/databases/redis/redis.service';
import { membershipCacheKey } from '@/shared/guards/org.guard';
import { AuditActions, AuditService } from '@/modules/audit/audit.service';
import { AuthRoles } from '../interfaces/auth.interface';

/**
 * Permanently deletes a user and their data.
 *  - Organizations where the user is the only member are deleted with everything in them (cascade).
 *  - Organizations with other members keep their work (projects, proposals, tasks, analyses, uploads);
 *    authorship is handed to another owner so nothing shared is lost. The user's membership,
 *    notifications, rules, AI conversations and tokens are deleted.
 *  - A sole owner of an organization that still has other members must transfer ownership first.
 *  - Audit and AI-usage rows are kept but anonymized (the user reference is nulled by the schema).
 */
@Injectable()
export class AccountDeletionService {
    private readonly logger = new Logger(AccountDeletionService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly redis: RedisService,
        private readonly audit: AuditService,
        private readonly gcs: GcsService,
    ) {}

    async deleteAccount(userId: string, password: string) {
        const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true, password: true, role: true } });
        if (!user) throw new NotFoundException('Account not found');
        if (!user.password || !(await bcrypt.compare(password, user.password))) throw new UnauthorizedException('Password is incorrect');
        if (user.role !== AuthRoles.USER) throw new BadRequestException('Platform staff accounts cannot be deleted from settings. Ask another administrator to remove it.');
        return this.purgeUser(user);
    }

    /**
     * Platform-admin deletion: same cleanup, but never blocked by ownership — if a shared organization has no
     * other owner, its longest-standing remaining member is promoted to owner and inherits authorship.
     */
    async deleteUserAsAdmin(userId: string) {
        const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true } });
        if (!user) throw new NotFoundException('User not found');
        return this.purgeUser(user, true);
    }

    private async purgeUser(user: { id: string; email: string }, force = false) {
        const userId = user.id;
        const memberships = await this.prisma.membership.findMany({
            where: { user_id: userId },
            select: { role: true, organization_id: true, organization: { select: { name: true } } },
        });

        const soleOrgIds: string[] = [];
        const sharedOrgs: { id: string; heir: string }[] = [];
        const blockers: string[] = [];
        const promote: { orgId: string; userId: string }[] = [];

        for (const m of memberships) {
            const others = await this.prisma.membership.findMany({
                where: { organization_id: m.organization_id, user_id: { not: userId } },
                select: { user_id: true, role: true },
                orderBy: { created_at: 'asc' },
            });
            if (!others.length) {
                soleOrgIds.push(m.organization_id);
                continue;
            }
            let heir = others.find((o) => o.role === OrgRole.OWNER)?.user_id;
            if (!heir && force) {
                heir = others[0].user_id;
                promote.push({ orgId: m.organization_id, userId: heir });
            }
            if (!heir) {
                // No other owner remains, so the user is the sole owner of an organization that still has members.
                blockers.push(m.organization.name);
                continue;
            }
            sharedOrgs.push({ id: m.organization_id, heir });
        }

        if (blockers.length) {
            throw new ConflictException(`You are the only owner of ${blockers.join(', ')}. Make another member an owner or remove the other members first.`);
        }

        // Stored files (GCS) that go away with this deletion, collected before the rows disappear.
        const keptOrgIds = sharedOrgs.map((o) => o.id);
        const filePaths = (
            await this.prisma.document.findMany({
                where: { OR: [{ user_uuid: userId, NOT: { organization_id: { in: keptOrgIds } } }, ...(soleOrgIds.length ? [{ organization_id: { in: soleOrgIds } }] : [])] },
                select: { path: true },
            })
        ).map((d) => d.path);

        await this.prisma.$transaction(
            async (tx) => {
                // 1. Organizations owned alone: delete with all their data (cascades).
                if (soleOrgIds.length) await tx.organization.deleteMany({ where: { id: { in: soleOrgIds } } });

                for (const p of promote) await tx.membership.updateMany({ where: { organization_id: p.orgId, user_id: p.userId }, data: { role: OrgRole.OWNER } });

                // 2. Shared organizations: hand authorship of team work to another owner (these FKs do not cascade).
                for (const { id: orgId, heir } of sharedOrgs) {
                    const mine = { created_by_id: userId, organization_id: orgId };
                    await tx.project.updateMany({ where: mine, data: { created_by_id: heir } });
                    await tx.savedSearch.updateMany({ where: mine, data: { created_by_id: heir } });
                    await tx.bidAnalysis.updateMany({ where: mine, data: { created_by_id: heir } });
                    await tx.priceAnalysis.updateMany({ where: mine, data: { created_by_id: heir } });
                    await tx.proposal.updateMany({ where: mine, data: { created_by_id: heir } });
                    await tx.task.updateMany({ where: mine, data: { created_by_id: heir } });
                    await tx.proposalVersion.updateMany({ where: { created_by_id: userId, proposal: { organization_id: orgId } }, data: { created_by_id: heir } });
                    await tx.document.updateMany({ where: { user_uuid: userId, organization_id: orgId }, data: { user_uuid: heir } });
                }

                // 3. Rows keyed by plain user ids (no foreign key) and invitations addressed to this email.
                await tx.searchLog.deleteMany({ where: { user_id: userId } });
                await tx.document.deleteMany({ where: { user_uuid: userId } });
                await tx.invitation.deleteMany({ where: { email: user.email.toLowerCase() } });

                // 4. The user: cascades memberships, notifications, rules, AI conversations, comments, reset tokens, sent invitations.
                await tx.user.delete({ where: { id: userId } });
            },
            { timeout: 60_000 },
        );

        await this.gcs.deletePathsQuietly(filePaths);
        await Promise.all(memberships.map((m) => this.redis.del(membershipCacheKey(userId, m.organization_id)).catch(() => undefined)));
        this.logger.log(`Account deleted (${soleOrgIds.length} organization(s) removed, ${sharedOrgs.length} handed over)`);
        // Logged without user/email: the user no longer exists and personal data must not linger in the audit trail.
        this.audit.log({ action: AuditActions.ACCOUNT_DELETED, metadata: { organizations_deleted: soleOrgIds.length, organizations_left: sharedOrgs.length } });
        return { success: true };
    }
}
