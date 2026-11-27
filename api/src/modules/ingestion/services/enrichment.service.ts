import { Injectable, Logger } from '@nestjs/common';
import { ProcurementStatus } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { stableHash } from '@/shared/utils/text/hash.utils';
import { EsidisServicesAdapter, EsidisWorksAdapter, esidisSourceForPlatform, SourceStructureChangedError } from '@/integrations/procurement/adapters/esidis/esidis.adapter';
import { SourceCode, SourceCodes } from '@/integrations/procurement/interfaces/procurement-source.interface';
import { SourceRegistryService } from './source-registry.service';

export interface EnrichmentStats {
    fetched: number;
    updated: number;
    skipped: number;
    failed: number;
    statusChanges: { id: string; from: ProcurementStatus; to: ProcurementStatus }[];
    changedOpportunityIds: string[];
    structureErrors: number;
}

const REFRESH_AFTER_MS = 20 * 3600 * 1000;

/**
 * Enriches canonical opportunities with ESIDIS data (official tender page link, budget,
 * deadline, award amount) and records ESIDIS as an additional source of the same
 * procurement — one canonical record, multiple source relationships.
 */
@Injectable()
export class EnrichmentService {
    private readonly logger = new Logger(EnrichmentService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly registry: SourceRegistryService,
        private readonly services: EsidisServicesAdapter,
        private readonly works: EsidisWorksAdapter,
    ) {}

    async enrich(code: SourceCode, limit: number): Promise<EnrichmentStats> {
        const adapter = code === SourceCodes.ESIDIS_WORKS ? this.works : this.services;
        const sourceId = await this.registry.sourceId(code);
        const stats: EnrichmentStats = { fetched: 0, updated: 0, skipped: 0, failed: 0, statusChanges: [], changedOpportunityIds: [], structureErrors: 0 };

        const enrichedRecently = await this.prisma.sourceRecord.findMany({
            where: { source_id: sourceId, retrieved_at: { gte: new Date(Date.now() - REFRESH_AFTER_MS) } },
            select: { opportunity_id: true },
        });
        const skipIds = new Set(enrichedRecently.map((r) => r.opportunity_id).filter(Boolean) as string[]);

        const candidates = await this.prisma.opportunity.findMany({
            where: {
                procedure_number: { not: null },
                status: { in: [ProcurementStatus.ACTIVE, ProcurementStatus.CLOSED] },
                submission_deadline: { gte: new Date(Date.now() - 90 * 86_400_000) },
                id: { notIn: [...skipIds].slice(0, 5000) },
            },
            select: { id: true, procedure_number: true, platform: true, status: true, estimated_value: true, estimated_value_with_vat: true, submission_deadline: true, award_value: true },
            orderBy: { submission_deadline: 'asc' },
            take: limit * 3,
        });

        const eligible = candidates.filter((c) => esidisSourceForPlatform(c.platform) === code && /^\d{3,10}$/.test(c.procedure_number ?? '')).slice(0, limit);

        for (const opp of eligible) {
            try {
                const enrichment = await adapter.enrich(opp.procedure_number!);
                stats.fetched++;
                if (!enrichment) {
                    stats.skipped++;
                    continue;
                }
                const hash = stableHash(enrichment.fields);
                const deadlineChanged =
                    enrichment.submissionDeadline && (!opp.submission_deadline || Math.abs(enrichment.submissionDeadline.getTime() - opp.submission_deadline.getTime()) > 60_000);
                const nextStatus =
                    deadlineChanged && (opp.status === ProcurementStatus.ACTIVE || opp.status === ProcurementStatus.CLOSED)
                        ? enrichment.submissionDeadline! > new Date()
                            ? ProcurementStatus.ACTIVE
                            : ProcurementStatus.CLOSED
                        : opp.status;

                await this.prisma.opportunity.update({
                    where: { id: opp.id },
                    data: {
                        official_url: enrichment.officialUrl,
                        estimated_value: opp.estimated_value ?? enrichment.estimatedValue,
                        estimated_value_with_vat: opp.estimated_value_with_vat ?? enrichment.estimatedValueWithVat,
                        submission_deadline: enrichment.submissionDeadline ?? undefined,
                        award_value: opp.award_value ?? enrichment.awardValue,
                        status: nextStatus,
                    },
                });
                await this.prisma.sourceRecord.upsert({
                    where: { source_id_dataset_source_record_id: { source_id: sourceId, dataset: 'tender', source_record_id: enrichment.sourceRecordId } },
                    create: { source_id: sourceId, dataset: 'tender', source_record_id: enrichment.sourceRecordId, source_url: enrichment.officialUrl, content_hash: hash, raw: enrichment.fields, published_at: enrichment.publishedAt, opportunity_id: opp.id },
                    update: { content_hash: hash, raw: enrichment.fields, retrieved_at: new Date(), opportunity_id: opp.id },
                });
                if (nextStatus !== opp.status) stats.statusChanges.push({ id: opp.id, from: opp.status, to: nextStatus });
                if (deadlineChanged) stats.changedOpportunityIds.push(opp.id);
                stats.updated++;
            } catch (error) {
                stats.failed++;
                if (error instanceof SourceStructureChangedError) {
                    stats.structureErrors++;
                    // Layout changed: stop early rather than hammering the source with requests we cannot parse.
                    if (stats.structureErrors >= 3) throw error;
                }
                this.logger.warn(`[${code}] enrichment failed for ${opp.procedure_number}: ${error.message}`);
            }
        }
        return stats;
    }
}
