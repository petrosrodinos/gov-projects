import { Injectable } from '@nestjs/common';
import { ConsultationStatus, ProcurementStatus } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';

/**
 * Time-derived lifecycle transitions: an ACTIVE tender whose deadline passed becomes
 * CLOSED, so a closed competition is never presented as biddable (spec §6, §58).
 */
@Injectable()
export class StatusRefreshService {
    constructor(private readonly prisma: PrismaService) {}

    async refresh(): Promise<{ closedIds: string[]; consultationsClosed: number }> {
        const now = new Date();
        const expired = await this.prisma.opportunity.findMany({
            where: { status: ProcurementStatus.ACTIVE, submission_deadline: { lt: now } },
            select: { id: true },
            take: 5000,
        });
        if (expired.length) {
            await this.prisma.opportunity.updateMany({ where: { id: { in: expired.map((e) => e.id) } }, data: { status: ProcurementStatus.CLOSED } });
        }
        // Tenders still marked UNKNOWN but with a future deadline can safely be ACTIVE.
        await this.prisma.opportunity.updateMany({
            where: { status: ProcurementStatus.UNKNOWN, stage: 'TENDER', submission_deadline: { gt: now }, cancelled_at: null },
            data: { status: ProcurementStatus.ACTIVE },
        });
        const consultations = await this.prisma.consultation.updateMany({
            where: { status: ConsultationStatus.OPEN, comment_deadline: { lt: now } },
            data: { status: ConsultationStatus.CLOSED },
        });
        return { closedIds: expired.map((e) => e.id), consultationsClosed: consultations.count };
    }
}
