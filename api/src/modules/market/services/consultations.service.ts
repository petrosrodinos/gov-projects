import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { AuditActions, AuditService } from '@/modules/audit/audit.service';
import { OrgContext } from '@/shared/interfaces/org-context.interface';
import { normalizeText } from '@/shared/utils/text/text.utils';
import { paginate, skipTake } from '@/shared/utils/pagination/pagination.utils';
import type { ConsultationQueryType } from '../dto/market-query.schema';
import { MarketScopeService } from './market-scope.service';

/** Preliminary market consultations (upcoming procurement activity). */
@Injectable()
export class ConsultationsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly scope: MarketScopeService,
        private readonly audit: AuditService,
    ) {}

    async findAll(orgId: string, q: ConsultationQueryType) {
        const scope = q.project_id ? await this.scope.resolve(orgId, { project_id: q.project_id }) : null;
        const and: Prisma.ConsultationWhereInput[] = [];
        if (q.q) and.push({ OR: [{ normalized_title: { contains: normalizeText(q.q) } }, { authority_name: { contains: q.q, mode: 'insensitive' } }, { reference_number: q.q }] });
        if (q.status?.length) and.push({ status: { in: q.status } });
        if (q.saved) and.push({ trackings: { some: { organization_id: orgId, is_saved: true } } });
        if (q.cpv?.length) and.push({ OR: q.cpv.map((c) => ({ cpv_codes: { has: c } })) });
        if (q.authority_id?.length) and.push({ authority_id: { in: q.authority_id } });
        if (q.published_from || q.published_to) and.push({ published_at: { ...(q.published_from && { gte: q.published_from }), ...(q.published_to && { lte: q.published_to }) } });
        if (scope) {
            const codes = await this.scope.expandCpvCodes(scope.cpvPrefixes);
            const or: Prisma.ConsultationWhereInput[] = [
                ...(codes.length ? [{ cpv_codes: { hasSome: codes } }] : []),
                ...scope.keywords.map((k) => ({ normalized_title: { contains: normalizeText(k) } })),
            ];
            if (or.length) and.push({ OR: or });
        }
        const where: Prisma.ConsultationWhereInput = and.length ? { AND: and } : {};
        const [items, total] = await Promise.all([
            this.prisma.consultation.findMany({
                where,
                orderBy: [q.order_by === 'deadline' ? { comment_deadline: { sort: 'asc', nulls: 'last' } } : { published_at: { sort: 'desc', nulls: 'last' } }, { id: 'asc' }],
                ...skipTake(q.page, q.limit),
                select: { id: true, reference_number: true, title: true, status: true, authority_name: true, published_at: true, comment_deadline: true, cpv_codes: true, estimated_value: true, official_url: true, source_code: true, retrieved_at: true, opportunity_id: true, authority: { select: { id: true, name: true } }, trackings: { where: { organization_id: orgId }, select: { is_saved: true } } },
            }),
            this.prisma.consultation.count({ where }),
        ]);
        return paginate(
            items.map(({ trackings, ...c }) => ({ ...c, tracking: trackings[0] ?? null })),
            total,
            q.page,
            q.limit,
        );
    }

    async findOne(id: string, orgId: string) {
        const consultation = await this.prisma.consultation.findUnique({
            where: { id },
            include: {
                authority: true,
                documents: { select: { id: true, name: true, document_type: true, source_url: true, published_at: true, text_status: true } },
                opportunity: { select: { id: true, title: true, status: true, submission_deadline: true } },
                source_records: { select: { source_record_id: true, source_url: true, retrieved_at: true, source: { select: { code: true, name: true } } } },
                trackings: { where: { organization_id: orgId }, select: { is_saved: true } },
            },
        });
        if (!consultation) throw new NotFoundException('Consultation not found');
        const cpvs = consultation.cpv_codes.length ? await this.prisma.cpv.findMany({ where: { code: { in: consultation.cpv_codes } }, select: { code: true, description_el: true, description_en: true } }) : [];
        const { trackings, ...rest } = consultation;
        return { ...rest, cpvs, tracking: trackings[0] ?? null };
    }

    /**
     * Save / unsave a consultation for the organization. Uses the same tracking table and the same semantics as saving
     * an opportunity (one row per organization and item), so "saved" behaves identically for both.
     */
    async setSaved(org: OrgContext, userId: string, consultationId: string, saved: boolean) {
        const exists = await this.prisma.consultation.findUnique({ where: { id: consultationId }, select: { id: true } });
        if (!exists) throw new NotFoundException('Consultation not found');

        const where = { organization_id_consultation_id: { organization_id: org.id, consultation_id: consultationId } };
        const before = await this.prisma.opportunityTracking.findUnique({ where, select: { is_saved: true } });
        const tracking = await this.prisma.opportunityTracking.upsert({
            where,
            create: { organization_id: org.id, consultation_id: consultationId, is_saved: saved },
            update: { is_saved: saved },
            select: { is_saved: true },
        });
        if (saved !== (before?.is_saved ?? false)) {
            this.audit.log({ action: AuditActions.CONSULTATION_SAVED, organizationId: org.id, userId, entityType: 'consultation', entityId: consultationId, metadata: { saved } });
        }
        return tracking;
    }
}
