import { Injectable, NotFoundException } from '@nestjs/common';
import { SavedItemType } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { AuditActions, AuditService } from '@/modules/audit/audit.service';
import type { OrgContext } from '@/shared/interfaces/org-context.interface';

/** The column of `saved_items` that holds the target id for each item type. */
const TARGET_COLUMN = {
    [SavedItemType.OPPORTUNITY]: 'opportunity_id',
    [SavedItemType.CONSULTATION]: 'consultation_id',
    [SavedItemType.AWARD]: 'award_id',
    [SavedItemType.CONTRACT]: 'contract_id',
} as const;

/**
 * Save / unsave for every saveable item (opportunities, consultations, awards, contracts), backed by the single
 * `saved_items` table. A row exists only while the item is saved; both operations are idempotent.
 */
@Injectable()
export class SavedItemsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly audit: AuditService,
    ) {}

    async save(org: OrgContext, userId: string, type: SavedItemType, itemId: string) {
        await this.assertExists(type, itemId);
        const column = TARGET_COLUMN[type];
        const alreadySaved = await this.prisma.savedItem.count({ where: { organization_id: org.id, [column]: itemId } });
        if (!alreadySaved) {
            // A concurrent save of the same item loses the race on the unique index: the item is saved either way.
            await this.prisma.savedItem.create({ data: { organization_id: org.id, item_type: type, [column]: itemId, saved_by_id: userId } }).catch((error: { code?: string }) => {
                if (error.code !== 'P2002') throw error;
            });
            this.audit.log({ action: AuditActions.SAVED_ITEM_ADDED, organizationId: org.id, userId, entityType: type.toLowerCase(), entityId: itemId });
        }
        return { is_saved: true };
    }

    async unsave(org: OrgContext, userId: string, type: SavedItemType, itemId: string) {
        await this.assertExists(type, itemId);
        const { count } = await this.prisma.savedItem.deleteMany({ where: { organization_id: org.id, [TARGET_COLUMN[type]]: itemId } });
        if (count) this.audit.log({ action: AuditActions.SAVED_ITEM_REMOVED, organizationId: org.id, userId, entityType: type.toLowerCase(), entityId: itemId });
        return { is_saved: false };
    }

    private async assertExists(type: SavedItemType, id: string) {
        const where = { where: { id } };
        const count = await {
            [SavedItemType.OPPORTUNITY]: () => this.prisma.opportunity.count(where),
            [SavedItemType.CONSULTATION]: () => this.prisma.consultation.count(where),
            [SavedItemType.AWARD]: () => this.prisma.award.count(where),
            [SavedItemType.CONTRACT]: () => this.prisma.contract.count(where),
        }[type]();
        if (!count) throw new NotFoundException(`${type.charAt(0)}${type.slice(1).toLowerCase()} not found`);
    }
}
