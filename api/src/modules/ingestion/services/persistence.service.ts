import { Injectable, Logger } from '@nestjs/common';
import { Prisma, ProcurementStage, ProcurementStatus } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { normalizeText } from '@/shared/utils/text/text.utils';
import { stableHash } from '@/shared/utils/text/hash.utils';
import { toRegionCode } from '@/shared/config/geography/nuts-regions';
import {
    NormalizedAward,
    NormalizedConsultation,
    NormalizedContract,
    NormalizedDocument,
    NormalizedOpportunity,
    NormalizedPayment,
    NormalizedRecord,
} from '@/integrations/procurement/interfaces/procurement-source.interface';
import { EntityResolutionService, OpportunityCandidate } from './entity-resolution.service';

export interface PersistResult {
    created: number;
    updated: number;
    skipped: number;
    failed: number;
    /** Opportunities created or materially changed (to re-run matching). */
    changedOpportunityIds: string[];
    /** Opportunities whose lifecycle status changed: id → [from, to]. */
    statusChanges: { id: string; from: ProcurementStatus; to: ProcurementStatus }[];
    newConsultationIds: string[];
}

const emptyResult = (): PersistResult => ({ created: 0, updated: 0, skipped: 0, failed: 0, changedOpportunityIds: [], statusChanges: [], newConsultationIds: [] });

/** Status precedence: later lifecycle stages override earlier ones, never the reverse. */
const STATUS_RANK: Record<ProcurementStatus, number> = {
    UNKNOWN: 0,
    UPCOMING: 1,
    ACTIVE: 2,
    CLOSED: 3,
    AWARDED: 4,
    CONTRACTED: 5,
    PAID: 6,
    HISTORICAL: 7,
    CANCELLED: 8,
};

const DAY_MS = 86_400_000;

/**
 * Persists normalized source records into the canonical model, preserving provenance
 * (source, original id, URL, retrieval time, raw payload for low-volume datasets) and
 * resolving duplicates across sources and lifecycle stages. Change detection uses a
 * content hash so unchanged records are skipped and AI analyses are not regenerated.
 */
@Injectable()
export class PersistenceService {
    private readonly logger = new Logger(PersistenceService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly resolver: EntityResolutionService,
    ) {}

    async persistBatch(sourceId: string, sourceCode: string, records: NormalizedRecord[]): Promise<PersistResult> {
        const result = emptyResult();
        if (!records.length) return result;

        const groups = {
            opportunity: records.filter((r): r is NormalizedOpportunity => r.kind === 'opportunity'),
            award: records.filter((r): r is NormalizedAward => r.kind === 'award'),
            contract: records.filter((r): r is NormalizedContract => r.kind === 'contract'),
            payment: records.filter((r): r is NormalizedPayment => r.kind === 'payment'),
            consultation: records.filter((r): r is NormalizedConsultation => r.kind === 'consultation'),
        };

        const authorityIds = await this.resolver.resolveAuthorities(records.map((r) => r.authority));
        const authorityOf = (r: NormalizedRecord) => (r.authority ? authorityIds.get(this.resolver.authorityKey(r.authority)) ?? null : null);

        if (groups.opportunity.length) await this.persistOpportunities(sourceId, sourceCode, groups.opportunity, authorityOf, result);
        if (groups.consultation.length) await this.persistConsultations(sourceId, sourceCode, groups.consultation, authorityOf, result);
        if (groups.award.length) await this.persistAwards(sourceId, sourceCode, groups.award, authorityOf, result);
        if (groups.contract.length) await this.persistContracts(sourceId, sourceCode, groups.contract, authorityOf, result);
        if (groups.payment.length) await this.persistPayments(sourceId, sourceCode, groups.payment, authorityOf, result);

        return result;
    }

    // ── Opportunities (tenders & upcoming requests) ─────────────────────────

    private async persistOpportunities(sourceId: string, sourceCode: string, records: NormalizedOpportunity[], authorityOf: (r: NormalizedRecord) => string | null, result: PersistResult) {
        const refs = records.map((r) => r.sourceRecordId);
        const existing = await this.prisma.opportunity.findMany({
            where: { primary_source_code: sourceCode, source_record_id: { in: refs } },
            select: { id: true, source_record_id: true, content_hash: true, status: true, data_version: true },
        });
        const existingByRef = new Map(existing.map((e) => [e.source_record_id, e]));
        const crossRefs = Array.from(new Set(records.flatMap((r) => [r.sourceRecordId, ...r.relatedReferences])));
        const referenced = await this.resolver.findByReferences(crossRefs);

        for (const record of records) {
            try {
                const hash = stableHash(record.raw);
                const authorityId = authorityOf(record);
                const current = existingByRef.get(record.sourceRecordId);

                if (current) {
                    if (current.content_hash === hash) {
                        result.skipped++;
                        continue;
                    }
                    const status = this.mergeStatus(current.status, record.status);
                    await this.prisma.opportunity.update({
                        where: { id: current.id },
                        data: { ...this.opportunityData(record, authorityId, hash), status, data_version: { increment: 1 } },
                    });
                    await this.upsertSourceRecord(sourceId, record, hash, { opportunity_id: current.id });
                    await this.upsertDocuments(sourceCode, record.documents, { opportunity_id: current.id });
                    if (status !== current.status) result.statusChanges.push({ id: current.id, from: current.status, to: status });
                    result.changedOpportunityIds.push(current.id);
                    result.updated++;
                    continue;
                }

                // Same procurement already known from another stage/amendment (e.g. approved request → notice).
                const canonical = this.findCanonical(referenced, record);
                if (canonical) {
                    const promote = record.stage === ProcurementStage.TENDER && canonical.stage === ProcurementStage.REQUEST;
                    const previous = await this.prisma.opportunity.findUnique({ where: { id: canonical.id }, select: { status: true, related_references: true, source_record_id: true } });
                    const related = Array.from(new Set([...(previous?.related_references ?? []), ...record.relatedReferences, record.sourceRecordId, previous?.source_record_id ?? ''].filter(Boolean)));

                    if (promote || this.isAmendment(record, canonical)) {
                        const status = promote ? record.status : this.mergeStatus(previous!.status, record.status);
                        await this.prisma.opportunity.update({
                            where: { id: canonical.id },
                            data: { ...this.opportunityData(record, authorityId, hash), status, related_references: related, data_version: { increment: 1 } },
                        });
                        if (previous && status !== previous.status) result.statusChanges.push({ id: canonical.id, from: previous.status, to: status });
                        result.changedOpportunityIds.push(canonical.id);
                        result.updated++;
                    } else {
                        await this.prisma.opportunity.update({ where: { id: canonical.id }, data: { related_references: related } });
                        result.skipped++;
                    }
                    await this.upsertSourceRecord(sourceId, record, hash, { opportunity_id: canonical.id });
                    await this.upsertDocuments(sourceCode, record.documents, { opportunity_id: canonical.id });
                    continue;
                }

                const created = await this.prisma.opportunity.create({
                    data: { ...this.opportunityData(record, authorityId, hash), primary_source_code: sourceCode, source_record_id: record.sourceRecordId },
                    select: { id: true },
                });
                await this.upsertSourceRecord(sourceId, record, hash, { opportunity_id: created.id });
                await this.upsertDocuments(sourceCode, record.documents, { opportunity_id: created.id });
                if (record.stage === ProcurementStage.TENDER && authorityId) await this.linkConsultations(created.id, authorityId, record);
                referenced.push({
                    id: created.id,
                    authority_id: authorityId,
                    normalized_title: normalizeText(record.title),
                    cpv_codes: record.cpvCodes,
                    published_at: record.publishedAt,
                    reference_number: record.referenceNumber,
                    related_references: record.relatedReferences,
                    procedure_number: record.procedureNumber,
                    stage: record.stage,
                });
                result.changedOpportunityIds.push(created.id);
                result.created++;
            } catch (error) {
                result.failed++;
                this.logger.warn(`Failed to persist opportunity ${record.sourceRecordId}: ${error.message}`);
            }
        }
    }

    private findCanonical(candidates: OpportunityCandidate[], record: NormalizedOpportunity): OpportunityCandidate | null {
        const byRef = this.resolver.matchByReference(
            candidates.filter((c) => c.reference_number !== record.sourceRecordId),
            [record.sourceRecordId, ...record.relatedReferences],
        );
        if (byRef) return byRef;
        if (record.procedureNumber) {
            return candidates.find((c) => c.procedure_number === record.procedureNumber && c.reference_number !== record.sourceRecordId) ?? null;
        }
        return null;
    }

    private isAmendment(record: NormalizedOpportunity, canonical: OpportunityCandidate): boolean {
        const raw = record.raw as Record<string, any>;
        return !!raw?.amendPreviousNotice || (canonical.stage === record.stage && !!record.procedureNumber && canonical.procedure_number === record.procedureNumber);
    }

    private opportunityData(record: NormalizedOpportunity, authorityId: string | null, hash: string) {
        return {
            title: record.title,
            normalized_title: normalizeText(record.title),
            description: record.description,
            status: record.status,
            stage: record.stage,
            procedure_type: record.procedureType,
            procedure_type_raw: record.procedureTypeRaw,
            contract_type: record.contractType,
            contract_type_raw: record.contractTypeRaw,
            notice_type: record.noticeType,
            legal_context: record.legalContext,
            award_criteria: record.awardCriteria,
            authority_id: authorityId,
            reference_number: record.referenceNumber,
            // undefined keeps a system number found earlier in the tender documents
            procedure_number: record.procedureNumber ?? undefined,
            platform: record.platform,
            estimated_value: record.estimatedValue,
            estimated_value_with_vat: record.estimatedValueWithVat,
            currency: record.currency,
            published_at: record.publishedAt,
            submission_deadline: record.submissionDeadline,
            cancelled_at: record.cancelledAt,
            nuts_code: record.nutsCode,
            region_code: toRegionCode(record.nutsCode),
            city: record.city,
            cpv_codes: record.cpvCodes,
            main_cpv: record.cpvCodes[0] ?? null,
            duration_value: record.durationValue,
            duration_unit: record.durationUnit,
            requires_espd: record.requiresEspd,
            official_url: record.officialUrl,
            retrieved_at: new Date(),
            source_updated_at: record.sourceUpdatedAt,
            content_hash: hash,
            related_references: record.relatedReferences,
        } satisfies Prisma.OpportunityUncheckedUpdateInput;
    }

    private mergeStatus(current: ProcurementStatus, incoming: ProcurementStatus): ProcurementStatus {
        if (incoming === ProcurementStatus.CANCELLED) return incoming;
        // A tender re-read from source can move ACTIVE↔CLOSED (deadline extensions) but must
        // not downgrade a status derived from later lifecycle records (award/contract/payment).
        if (STATUS_RANK[current] >= STATUS_RANK[ProcurementStatus.AWARDED] && current !== ProcurementStatus.CANCELLED) return current;
        return incoming === ProcurementStatus.UNKNOWN ? current : incoming;
    }

    private async linkConsultations(opportunityId: string, authorityId: string, record: NormalizedOpportunity) {
        const since = new Date((record.publishedAt ?? new Date()).getTime() - 540 * DAY_MS);
        const consultations = await this.prisma.consultation.findMany({
            where: { authority_id: authorityId, opportunity_id: null, published_at: { gte: since } },
            select: { id: true, normalized_title: true, cpv_codes: true },
            take: 200,
        });
        const title = normalizeText(record.title);
        for (const c of consultations) {
            const cpvMatch = c.cpv_codes.some((code) => record.cpvCodes.includes(code));
            const sim = this.similarity(title, c.normalized_title);
            if ((cpvMatch && sim >= 0.25) || sim >= 0.45) {
                await this.prisma.consultation.update({ where: { id: c.id }, data: { opportunity_id: opportunityId } });
            }
        }
    }

    private similarity(a: string, b: string): number {
        const ta = new Set(a.split(' ').filter((t) => t.length > 3));
        const tb = new Set(b.split(' ').filter((t) => t.length > 3));
        if (!ta.size || !tb.size) return 0;
        let inter = 0;
        ta.forEach((t) => {
            if (tb.has(t)) inter++;
        });
        return inter / Math.min(ta.size, tb.size);
    }

    // ── Consultations ───────────────────────────────────────────────────────

    private async persistConsultations(sourceId: string, sourceCode: string, records: NormalizedConsultation[], authorityOf: (r: NormalizedRecord) => string | null, result: PersistResult) {
        const existing = await this.prisma.consultation.findMany({
            where: { source_code: sourceCode, source_record_id: { in: records.map((r) => r.sourceRecordId) } },
            select: { id: true, source_record_id: true, content_hash: true },
        });
        const byId = new Map(existing.map((e) => [e.source_record_id, e]));

        for (const record of records) {
            try {
                const hash = stableHash(record.raw);
                const current = byId.get(record.sourceRecordId);
                const data = {
                    reference_number: record.referenceNumber,
                    title: record.title,
                    normalized_title: normalizeText(record.title),
                    description: record.description,
                    status: record.status,
                    authority_id: authorityOf(record),
                    authority_name: record.authorityName,
                    published_at: record.publishedAt,
                    comment_deadline: record.commentDeadline,
                    cpv_codes: record.cpvCodes,
                    estimated_value: record.estimatedValue,
                    consultation_type: record.consultationType,
                    official_url: record.officialUrl,
                    retrieved_at: new Date(),
                    source_updated_at: record.sourceUpdatedAt,
                    content_hash: hash,
                };

                if (current?.content_hash === hash) {
                    // Status is time-derived; keep it fresh even when content is unchanged.
                    await this.prisma.consultation.update({ where: { id: current.id }, data: { status: record.status } });
                    result.skipped++;
                    continue;
                }

                const saved = current
                    ? await this.prisma.consultation.update({ where: { id: current.id }, data, select: { id: true } })
                    : await this.prisma.consultation.create({ data: { ...data, source_code: sourceCode, source_record_id: record.sourceRecordId }, select: { id: true } });

                await this.upsertSourceRecord(sourceId, record, hash, { consultation_id: saved.id });
                await this.upsertDocuments(sourceCode, record.documents, { consultation_id: saved.id });
                if (current) result.updated++;
                else {
                    result.created++;
                    result.newConsultationIds.push(saved.id);
                }
            } catch (error) {
                result.failed++;
                this.logger.warn(`Failed to persist consultation ${record.sourceRecordId}: ${error.message}`);
            }
        }
    }

    // ── Awards / contracts / payments (historical intelligence) ─────────────

    private async persistAwards(sourceId: string, sourceCode: string, records: NormalizedAward[], authorityOf: (r: NormalizedRecord) => string | null, result: PersistResult) {
        const supplierIds = await this.resolver.resolveSuppliers(records.flatMap((r) => r.suppliers));
        const existing = await this.prisma.award.findMany({ where: { source_code: sourceCode, reference_number: { in: records.map((r) => r.sourceRecordId) } }, select: { id: true, reference_number: true, content_hash: true } });
        const byRef = new Map(existing.map((e) => [e.reference_number, e]));
        const linker = await this.buildLinker(records, authorityOf);

        for (const record of records) {
            try {
                const hash = stableHash(record.raw);
                const current = byRef.get(record.sourceRecordId);
                if (current?.content_hash === hash) {
                    result.skipped++;
                    continue;
                }
                const authorityId = authorityOf(record);
                const opportunity = linker(record, authorityId, record.awardDate, record.procedureType);
                const data = {
                    title: record.title,
                    normalized_title: normalizeText(record.title),
                    authority_id: authorityId,
                    opportunity_id: opportunity?.id ?? null,
                    procedure_type: record.procedureType,
                    contract_type: record.contractType,
                    award_value: record.awardValue,
                    award_value_with_vat: record.awardValueWithVat,
                    budget: record.budget,
                    award_date: record.awardDate,
                    cpv_codes: record.cpvCodes,
                    nuts_code: record.nutsCode,
                    region_code: toRegionCode(record.nutsCode),
                    cancelled: record.cancelled,
                    official_url: record.officialUrl,
                    document_url: record.documentUrl,
                    related_references: record.relatedReferences,
                    retrieved_at: new Date(),
                    content_hash: hash,
                };
                const saved = current
                    ? await this.prisma.award.update({ where: { id: current.id }, data, select: { id: true } })
                    : await this.prisma.award.create({ data: { ...data, source_code: sourceCode, reference_number: record.sourceRecordId }, select: { id: true } });

                const ids = record.suppliers.map((s) => supplierIds.get(this.resolver.supplierKey(s))).filter((x): x is string => !!x);
                if (ids.length) await this.prisma.awardSupplier.createMany({ data: ids.map((supplier_id) => ({ award_id: saved.id, supplier_id })), skipDuplicates: true });
                await this.upsertSourceRecord(sourceId, record, hash, { award_id: saved.id }, false);

                if (opportunity && !record.cancelled) {
                    await this.advanceOpportunity(opportunity.id, ProcurementStatus.AWARDED, { award_value: record.awardValue, award_date: record.awardDate }, result);
                }
                current ? result.updated++ : result.created++;
            } catch (error) {
                result.failed++;
                this.logger.warn(`Failed to persist award ${record.sourceRecordId}: ${error.message}`);
            }
        }
    }

    private async persistContracts(sourceId: string, sourceCode: string, records: NormalizedContract[], authorityOf: (r: NormalizedRecord) => string | null, result: PersistResult) {
        const supplierIds = await this.resolver.resolveSuppliers(records.flatMap((r) => r.suppliers));
        const existing = await this.prisma.contract.findMany({ where: { source_code: sourceCode, reference_number: { in: records.map((r) => r.sourceRecordId) } }, select: { id: true, reference_number: true, content_hash: true } });
        const byRef = new Map(existing.map((e) => [e.reference_number, e]));
        const linker = await this.buildLinker(records, authorityOf);

        for (const record of records) {
            try {
                const hash = stableHash(record.raw);
                const current = byRef.get(record.sourceRecordId);
                if (current?.content_hash === hash) {
                    result.skipped++;
                    continue;
                }
                const authorityId = authorityOf(record);
                const opportunity = linker(record, authorityId, record.signedDate, record.procedureType);
                const data = {
                    title: record.title,
                    normalized_title: normalizeText(record.title),
                    authority_id: authorityId,
                    opportunity_id: opportunity?.id ?? null,
                    procedure_type: record.procedureType,
                    contract_type: record.contractType,
                    contract_number: record.contractNumber,
                    contract_value: record.contractValue,
                    contract_value_with_vat: record.contractValueWithVat,
                    estimated_value: record.estimatedValue,
                    signed_date: record.signedDate,
                    start_date: record.startDate,
                    end_date: record.endDate,
                    bids_submitted: record.bidsSubmitted,
                    cpv_codes: record.cpvCodes,
                    nuts_code: record.nutsCode,
                    region_code: toRegionCode(record.nutsCode),
                    cancelled: record.cancelled,
                    notice_reference: record.noticeReference,
                    official_url: record.officialUrl,
                    related_references: record.relatedReferences,
                    retrieved_at: new Date(),
                    content_hash: hash,
                };
                const saved = current
                    ? await this.prisma.contract.update({ where: { id: current.id }, data, select: { id: true } })
                    : await this.prisma.contract.create({ data: { ...data, source_code: sourceCode, reference_number: record.sourceRecordId }, select: { id: true } });

                const ids = record.suppliers.map((s) => supplierIds.get(this.resolver.supplierKey(s))).filter((x): x is string => !!x);
                if (ids.length) await this.prisma.contractSupplier.createMany({ data: ids.map((supplier_id) => ({ contract_id: saved.id, supplier_id })), skipDuplicates: true });
                await this.upsertSourceRecord(sourceId, record, hash, { contract_id: saved.id }, false);

                if (opportunity && !record.cancelled) {
                    await this.advanceOpportunity(opportunity.id, ProcurementStatus.CONTRACTED, { contract_date: record.signedDate, award_value: record.contractValue }, result);
                }
                current ? result.updated++ : result.created++;
            } catch (error) {
                result.failed++;
                this.logger.warn(`Failed to persist contract ${record.sourceRecordId}: ${error.message}`);
            }
        }
    }

    private async persistPayments(sourceId: string, sourceCode: string, records: NormalizedPayment[], authorityOf: (r: NormalizedRecord) => string | null, result: PersistResult) {
        const supplierIds = await this.resolver.resolveSuppliers(records.map((r) => r.supplier).filter((s): s is NonNullable<typeof s> => !!s));
        const existing = await this.prisma.payment.findMany({ where: { source_code: sourceCode, reference_number: { in: records.map((r) => r.sourceRecordId) } }, select: { id: true, reference_number: true, content_hash: true } });
        const byRef = new Map(existing.map((e) => [e.reference_number, e]));
        const contractRefs = records.map((r) => r.contractReference).filter((x): x is string => !!x);
        const contracts = contractRefs.length
            ? await this.prisma.contract.findMany({ where: { reference_number: { in: contractRefs } }, select: { id: true, reference_number: true, opportunity_id: true } })
            : [];
        const contractByRef = new Map(contracts.map((c) => [c.reference_number, c]));

        for (const record of records) {
            try {
                const hash = stableHash(record.raw);
                const current = byRef.get(record.sourceRecordId);
                if (current?.content_hash === hash) {
                    result.skipped++;
                    continue;
                }
                const contract = record.contractReference ? contractByRef.get(record.contractReference) : undefined;
                const data = {
                    title: record.title,
                    authority_id: authorityOf(record),
                    supplier_id: record.supplier ? supplierIds.get(this.resolver.supplierKey(record.supplier)) ?? null : null,
                    contract_id: contract?.id ?? null,
                    contract_reference: record.contractReference,
                    award_reference: record.awardReference,
                    amount: record.amount,
                    amount_with_vat: record.amountWithVat,
                    payment_date: record.paymentDate,
                    cpv_codes: record.cpvCodes,
                    region_code: toRegionCode(record.nutsCode),
                    cancelled: record.cancelled,
                    official_url: record.officialUrl,
                    retrieved_at: new Date(),
                    content_hash: hash,
                };
                const saved = current
                    ? await this.prisma.payment.update({ where: { id: current.id }, data, select: { id: true } })
                    : await this.prisma.payment.create({ data: { ...data, source_code: sourceCode, reference_number: record.sourceRecordId }, select: { id: true } });
                await this.upsertSourceRecord(sourceId, record, hash, { payment_id: saved.id }, false);

                if (contract?.opportunity_id && !record.cancelled) await this.advanceOpportunity(contract.opportunity_id, ProcurementStatus.PAID, {}, result);
                current ? result.updated++ : result.created++;
            } catch (error) {
                result.failed++;
                this.logger.warn(`Failed to persist payment ${record.sourceRecordId}: ${error.message}`);
            }
        }
    }

    /**
     * Links already-stored awards/contracts that have no opportunity yet (they were imported before their tender,
     * e.g. during a historical backfill). Reference match only; advances the opportunity lifecycle like live ingestion.
     * Keyset-paginated by id so rows that never match are not re-scanned. Emits no notifications.
     */
    async relinkBatch(kind: 'award' | 'contract', afterId: string | null, take = 500): Promise<{ scanned: number; linked: number; lastId: string | null }> {
        const where = { opportunity_id: null, cancelled: false, NOT: { related_references: { isEmpty: true } }, ...(afterId && { id: { gt: afterId } }) };
        const rows =
            kind === 'award'
                ? (await this.prisma.award.findMany({ where, orderBy: { id: 'asc' }, take, select: { id: true, related_references: true, award_value: true, award_date: true } })).map((r) => ({ id: r.id, refs: r.related_references, value: r.award_value, date: r.award_date }))
                : (await this.prisma.contract.findMany({ where, orderBy: { id: 'asc' }, take, select: { id: true, related_references: true, contract_value: true, signed_date: true } })).map((r) => ({ id: r.id, refs: r.related_references, value: r.contract_value, date: r.signed_date }));
        if (!rows.length) return { scanned: 0, linked: 0, lastId: afterId };

        const candidates = await this.resolver.findByReferences(Array.from(new Set(rows.flatMap((r) => r.refs))));
        let linked = 0;
        for (const row of rows) {
            const match = this.resolver.matchByReference(candidates, row.refs);
            if (!match) continue;
            try {
                if (kind === 'award') {
                    await this.prisma.award.update({ where: { id: row.id }, data: { opportunity_id: match.id } });
                    await this.advanceOpportunity(match.id, ProcurementStatus.AWARDED, { award_value: row.value, award_date: row.date }, emptyResult());
                } else {
                    await this.prisma.contract.update({ where: { id: row.id }, data: { opportunity_id: match.id } });
                    await this.advanceOpportunity(match.id, ProcurementStatus.CONTRACTED, { contract_date: row.date, award_value: row.value }, emptyResult());
                }
                linked++;
            } catch (error) {
                this.logger.warn(`Relink failed for ${kind} ${row.id}: ${error.message}`);
            }
        }
        return { scanned: rows.length, linked, lastId: rows[rows.length - 1].id };
    }

    /** Number of stored awards/contracts still waiting to be linked to an opportunity. */
    async countUnlinked(): Promise<number> {
        const where = { opportunity_id: null, cancelled: false, NOT: { related_references: { isEmpty: true } } };
        const [awards, contracts] = await Promise.all([this.prisma.award.count({ where }), this.prisma.contract.count({ where })]);
        return awards + contracts;
    }

    /** Builds a matcher linking award/contract records to their canonical opportunity. */
    private async buildLinker(records: (NormalizedAward | NormalizedContract)[], authorityOf: (r: NormalizedRecord) => string | null) {
        const refs = Array.from(new Set(records.flatMap((r) => r.relatedReferences)));
        const byReference = await this.resolver.findByReferences(refs);
        const authorityIds = Array.from(new Set(records.map(authorityOf).filter((x): x is string => !!x)));
        const fuzzyCandidates = await this.resolver.loadAuthorityCandidates(authorityIds, new Date(Date.now() - 730 * DAY_MS));

        return (record: NormalizedAward | NormalizedContract, authorityId: string | null, date: Date | null, procedureType: NormalizedAward['procedureType']) =>
            this.resolver.matchByReference(byReference, record.relatedReferences) ??
            this.resolver.fuzzyMatch(fuzzyCandidates, { authorityId, title: record.title, cpvCodes: record.cpvCodes, date, procedureType });
    }

    private async advanceOpportunity(id: string, status: ProcurementStatus, data: Prisma.OpportunityUncheckedUpdateInput, result: PersistResult) {
        const current = await this.prisma.opportunity.findUnique({ where: { id }, select: { status: true } });
        if (!current) return;
        const next = STATUS_RANK[status] > STATUS_RANK[current.status] && current.status !== ProcurementStatus.CANCELLED ? status : current.status;
        const clean = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== null && v !== undefined));
        await this.prisma.opportunity.update({ where: { id }, data: { ...clean, status: next } });
        if (next !== current.status) result.statusChanges.push({ id, from: current.status, to: next });
    }

    // ── Provenance & documents ──────────────────────────────────────────────

    private async upsertSourceRecord(sourceId: string, record: NormalizedRecord, hash: string, link: Partial<Record<'opportunity_id' | 'consultation_id' | 'award_id' | 'contract_id' | 'payment_id', string>>, keepRaw = true) {
        const data = {
            source_url: record.sourceUrl,
            content_hash: hash,
            raw: keepRaw ? (record.raw as Prisma.InputJsonValue) : Prisma.DbNull,
            published_at: record.publishedAt,
            source_updated_at: record.sourceUpdatedAt,
            retrieved_at: new Date(),
            ...link,
        };
        await this.prisma.sourceRecord.upsert({
            where: { source_id_dataset_source_record_id: { source_id: sourceId, dataset: record.dataset, source_record_id: record.sourceRecordId } },
            create: { source_id: sourceId, dataset: record.dataset, source_record_id: record.sourceRecordId, ...data },
            update: data,
        });
    }

    private async upsertDocuments(sourceCode: string, documents: NormalizedDocument[], link: { opportunity_id?: string; consultation_id?: string }) {
        if (!documents.length) return;
        await this.prisma.procurementDocument.createMany({
            data: documents.map((d) => ({
                source_code: sourceCode,
                name: d.name,
                document_type: d.documentType,
                source_url: d.sourceUrl,
                published_at: d.publishedAt,
                mime_type: d.mimeType ?? null,
                ...link,
            })),
            skipDuplicates: true,
        });
    }
}
