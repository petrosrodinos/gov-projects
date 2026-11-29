import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SourceHealth } from 'generated/prisma';
import { SourceHttpClient, SourceUnavailableError } from '../../http/source-http.client';
import {
    HealthCheckResult,
    IntegrationMethods,
    KimdisDataset,
    KimdisDatasets,
    NormalizedDocument,
    NormalizedRecord,
    ProcurementSourceAdapter,
    SourceBatch,
    SourceCodes,
    SourceDiscovery,
    SourcePage,
    SyncCheckpointState,
    SyncContext,
} from '../../interfaces/procurement-source.interface';
import { mapAuction, mapContract, mapNotice, mapPayment, mapRequest } from './kimdis.mapper';

interface KimdisPage {
    content: Record<string, any>[];
    totalPages: number;
    totalElements: number;
    number: number;
    last: boolean;
}

const DAY_MS = 24 * 3600 * 1000;
/** Re-read the last days on every run to pick up late corrections (records update in place). */
const OVERLAP_DAYS = 2;

const toIsoDate = (d: Date) => d.toISOString().slice(0, 10);

/**
 * KIMDIS (ΚΗΜΔΗΣ) Open Data API adapter — official documented API.
 * POST /{dataset}?page=N with search criteria; 50 records/page; 350 req/min limit;
 * data refreshed daily. `dateFrom`/`dateTo` filter on submission date, which drives the
 * day-by-day resumable incremental sync below.
 */
@Injectable()
export class KimdisAdapter implements ProcurementSourceAdapter {
    readonly code = SourceCodes.KIMDIS;
    private readonly logger = new Logger(KimdisAdapter.name);
    private readonly baseUrl: string;
    private readonly requestMode: 'approved' | 'all' | 'none';

    constructor(
        private readonly http: SourceHttpClient,
        configService: ConfigService,
    ) {
        this.baseUrl = (configService.get<string>('KIMDIS_BASE_URL') ?? 'https://cerpp.eprocurement.gov.gr/khmdhs-opendata').replace(/\/$/, '');
        this.requestMode = (configService.get<string>('KIMDIS_SYNC_REQUESTS') as any) ?? 'approved';
    }

    get datasets(): string[] {
        const base: string[] = [KimdisDatasets.NOTICE, KimdisDatasets.AUCTION, KimdisDatasets.CONTRACT, KimdisDatasets.PAYMENT];
        return this.requestMode === 'none' ? base : [KimdisDatasets.NOTICE, KimdisDatasets.REQUEST, ...base.slice(1)];
    }

    discover(): SourceDiscovery {
        return {
            code: this.code,
            name: 'KIMDIS Open Data API',
            method: IntegrationMethods.OPEN_DATA_API,
            baseUrl: this.baseUrl,
            datasets: this.datasets,
            endpoints: [
                { method: 'POST', path: '/notice?page={n}', description: 'Notices / invitations / declarations (PROC)' },
                { method: 'POST', path: '/request?page={n}', description: 'Primary & approved requests (REQ)' },
                { method: 'POST', path: '/auction?page={n}', description: 'Awards (AWRD)' },
                { method: 'POST', path: '/contract?page={n}', description: 'Contracts (SYMV)' },
                { method: 'POST', path: '/payment?page={n}', description: 'Payment orders (PAY)' },
                { method: 'GET', path: '/{dataset}/attachment/{referenceNumber}', description: 'Official PDF of an act' },
                { method: 'GET', path: '/adamChain/{referenceNumber}', description: 'Linked acts chain' },
            ],
            pagination: 'Spring Page: `page` query param (0-based), 50 items per page, totalPages/totalElements in body',
            rateLimit: '350 requests/minute (HTTP 429 on excess); platform default throttle is lower',
            notes: [
                'Documented at https://cerpp.eprocurement.gov.gr/khmdhs-opendata/help (OpenAPI: /v3/api-docs).',
                'dateFrom/dateTo filter on the KIMDIS submission date; data refreshed every 24h.',
                'Request flags isApproved/isApproval are ignored server-side; approved requests are filtered client-side.',
            ],
        };
    }

    async authenticate(): Promise<void> {
        // Open data API is public; no authentication required.
    }

    async search(dataset: string, params: Record<string, unknown>, page: number): Promise<SourcePage<unknown>> {
        const response = await this.http.request<KimdisPage>({
            sourceCode: this.code,
            method: 'POST',
            url: `${this.baseUrl}/${dataset}`,
            params: { page },
            data: params,
            headers: { 'Content-Type': 'application/json' },
        });
        const body = response.data;
        if (!body || !Array.isArray(body.content)) {
            throw new SourceUnavailableError(this.code, `Unexpected response shape for ${dataset}`, response.status, `/${dataset}`);
        }
        return { items: body.content, page: body.number ?? page, totalPages: body.totalPages ?? null, totalItems: body.totalElements ?? null };
    }

    async getDetails(referenceNumber: string, dataset?: string): Promise<unknown | null> {
        const target = dataset ?? this.datasetFromReference(referenceNumber);
        if (!target) return null;
        const page = await this.search(target, { referenceNumber }, 0);
        return page.items[0] ?? null;
    }

    async getLinkedActs(referenceNumber: string): Promise<Record<string, string[]> | null> {
        try {
            const response = await this.http.request<Record<string, string[]>>({ sourceCode: this.code, url: `${this.baseUrl}/adamChain/${encodeURIComponent(referenceNumber)}` });
            return response.data ?? null;
        } catch (error) {
            if (error instanceof SourceUnavailableError && error.status === 404) return null;
            throw error;
        }
    }

    getDocuments(raw: unknown, dataset?: string): NormalizedDocument[] {
        return this.normalize(dataset ?? KimdisDatasets.NOTICE, raw)?.documents ?? [];
    }

    normalize(dataset: string, raw: unknown): NormalizedRecord | null {
        const record = raw as Record<string, any>;
        if (!record?.referenceNumber) return null;
        switch (dataset as KimdisDataset) {
            case KimdisDatasets.NOTICE:
                return mapNotice(record, this.baseUrl);
            case KimdisDatasets.REQUEST:
                return mapRequest(record, this.baseUrl);
            case KimdisDatasets.AUCTION:
                return mapAuction(record, this.baseUrl);
            case KimdisDatasets.CONTRACT:
                return mapContract(record, this.baseUrl);
            case KimdisDatasets.PAYMENT:
                return mapPayment(record, this.baseUrl);
            default:
                return null;
        }
    }

    /**
     * Incremental sync, one submission-day window at a time. The checkpoint stores the last
     * fully processed day plus the page within the current day, so interrupted runs resume
     * exactly where they stopped and the full history is never re-imported.
     */
    async *getUpdates(dataset: string, checkpoint: SyncCheckpointState, context: SyncContext): AsyncGenerator<SourceBatch> {
        const now = new Date(toIsoDate(new Date()));
        const today = context.dateTo && context.dateTo < now ? context.dateTo : now;
        const resumeDay = (checkpoint.sourceCursor?.day as string | undefined) ?? null;
        const resumePage = (checkpoint.sourceCursor?.page as number | undefined) ?? 0;

        let day: Date;
        if (resumeDay) day = new Date(resumeDay);
        else if (checkpoint.lastSourceDate) day = new Date(checkpoint.lastSourceDate.getTime() - OVERLAP_DAYS * DAY_MS);
        else day = new Date(now.getTime() - context.backfillDays * DAY_MS);

        let pagesUsed = 0;
        let page = resumeDay ? resumePage : 0;

        while (day <= today) {
            if (context.signal?.aborted) return;
            const isoDay = toIsoDate(day);
            const result = await this.search(dataset, { dateFrom: isoDay, dateTo: isoDay }, page);
            pagesUsed++;

            const records = result.items
                .filter((item: any) => dataset !== KimdisDatasets.REQUEST || this.requestMode === 'all' || item?.approved === true)
                .map((item) => this.normalize(dataset, item))
                .filter((r): r is NormalizedRecord => !!r);

            const lastPageOfDay = result.totalPages === null || page + 1 >= result.totalPages;
            const nextDay = new Date(day.getTime() + DAY_MS);
            const dayComplete = lastPageOfDay;

            yield {
                dataset,
                records,
                fetched: result.items.length,
                checkpoint: dayComplete
                    ? { lastSourceDate: day, lastPage: null, sourceCursor: nextDay <= today ? { day: toIsoDate(nextDay), page: 0 } : null }
                    : { lastPage: page + 1, sourceCursor: { day: isoDay, page: page + 1 } },
            };

            if (dayComplete) {
                day = nextDay;
                page = 0;
            } else {
                page++;
            }

            if (pagesUsed >= context.maxPages) {
                this.logger.log(`[KIMDIS/${dataset}] page budget (${context.maxPages}) reached; resuming next run from ${toIsoDate(day)} p${page}`);
                return;
            }
        }
    }

    async healthCheck(): Promise<HealthCheckResult> {
        const started = Date.now();
        try {
            const today = toIsoDate(new Date());
            await this.search(KimdisDatasets.NOTICE, { dateFrom: today, dateTo: today }, 0);
            const ms = Date.now() - started;
            return { health: ms > 10_000 ? SourceHealth.DEGRADED : SourceHealth.ONLINE, responseMs: ms, message: null };
        } catch (error) {
            return { health: SourceHealth.OFFLINE, responseMs: Date.now() - started, message: error.message };
        }
    }

    private datasetFromReference(ref: string): KimdisDataset | null {
        if (/REQ/.test(ref)) return KimdisDatasets.REQUEST;
        if (/PROC/.test(ref)) return KimdisDatasets.NOTICE;
        if (/AWRD/.test(ref)) return KimdisDatasets.AUCTION;
        if (/SYMV/.test(ref)) return KimdisDatasets.CONTRACT;
        if (/PAY/.test(ref)) return KimdisDatasets.PAYMENT;
        return null;
    }
}
