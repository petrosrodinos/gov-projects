import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { savedByOrganization, savedSelect, withIsSaved } from '@/modules/saved-items/utils/saved-items.utils';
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
    ) {}

    async findAll(orgId: string, q: ConsultationQueryType) {
        const scope = q.project_id ? await this.scope.resolve(orgId, { project_id: q.project_id }) : null;
        const and: Prisma.ConsultationWhereInput[] = [];
        if (q.q) and.push({ OR: [{ normalized_title: { contains: normalizeText(q.q) } }, { authority_name: { contains: q.q, mode: 'insensitive' } }, { reference_number: q.q }] });
        if (q.status?.length) and.push({ status: { in: q.status } });
        if (q.saved) and.push(savedByOrganization(orgId));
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
                select: { id: true, reference_number: true, title: true, status: true, authority_name: true, published_at: true, comment_deadline: true, cpv_codes: true, estimated_value: true, official_url: true, source_code: true, retrieved_at: true, opportunity_id: true, authority: { select: { id: true, name: true } }, ...savedSelect(orgId) },
            }),
            this.prisma.consultation.count({ where }),
        ]);
        return paginate(items.map(withIsSaved), total, q.page, q.limit);
    }

    async findOne(id: string, orgId: string) {
        const consultation = await this.prisma.consultation.findUnique({
            where: { id },
            include: {
                authority: true,
                documents: { select: { id: true, name: true, document_type: true, source_url: true, published_at: true, text_status: true } },
                opportunity: { select: { id: true, title: true, status: true, submission_deadline: true } },
                source_records: { select: { source_record_id: true, source_url: true, retrieved_at: true, source: { select: { code: true, name: true } } } },
                ...savedSelect(orgId),
            },
        });
        if (!consultation) throw new NotFoundException('Consultation not found');
        const cpvs = consultation.cpv_codes.length ? await this.prisma.cpv.findMany({ where: { code: { in: consultation.cpv_codes } }, select: { code: true, description_el: true, description_en: true } }) : [];
        return { ...withIsSaved(consultation), cpvs };
    }
}
