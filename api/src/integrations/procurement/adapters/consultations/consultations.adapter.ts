import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { XMLParser } from 'fast-xml-parser';
import { ConsultationStatus, SourceHealth } from 'generated/prisma';
import { extractCpvCodes } from '@/shared/utils/text/text.utils';
import { SourceHttpClient, SourceUnavailableError } from '../../http/source-http.client';
import {
    HealthCheckResult,
    IntegrationMethods,
    NormalizedConsultation,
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
import { parseSourceDate } from '../../mappings/procurement-mappings';

interface DeliberationRecord {
    dbid: number;
    status: number | null;
    endDate: string | null;
    lastUpdateDate: string | null;
    organization: string | null;
    publicationDate: string | null;
    referenceNumber: string | null;
    title: string;
    description: string | null;
    hasFile?: boolean;
    pdfFileName?: string | null;
    hasInvitationFile?: boolean;
    invitationFileName?: string | null;
    hasCompletionFile?: boolean;
    completionFileName?: string | null;
    confidential?: boolean;
    aaht?: string | null;
    aahtName?: string | null;
    type?: number | null;
}

/** Raw comment as served by `GET /deliberationComment/deliberation/{dbid}` (the commenter's email is present but never read). */
interface DeliberationCommentRecord {
    comDbId: number;
    comName: string | null;
    comTitle: string | null;
    comComment: string | null;
    postedDate: string | null;
    isRejected?: boolean;
}

/** A public consultation comment, without personal contact data. */
export interface ConsultationCommentRecord {
    sourceCommentId: number;
    authorName: string | null;
    title: string | null;
    body: string;
    postedAt: Date | null;
}

const DATASET = 'deliberation';
/** Stop walking forward after this many consecutive missing ids. */
const MAX_CONSECUTIVE_MISSES = 15;
/** First-run backfill depth in ids when no checkpoint exists. */
const INITIAL_ID_WINDOW = 400;
const BATCH_SIZE = 20;

/** "68.200,00 ευρώ" style amounts mentioned in the consultation title. */
const extractAmount = (text: string): number | null => {
    const match = text.match(/(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?)\s*(?:€|ευρώ|ευρω|EUR)/i);
    if (!match) return null;
    const n = Number(match[1].replace(/\./g, '').replace(',', '.'));
    return Number.isFinite(n) ? n : null;
};

/**
 * Preliminary market consultations (cerpp.eprocurement.gov.gr/deliberation).
 * The public React app talks to `deliberationWebApi`: an RSS feed of the latest
 * consultations plus `GET /deliberation/{dbid}` per record (ids are sequential).
 * The JSON search endpoint rejects anonymous calls, so incremental sync walks ids
 * forward from the checkpoint, bounded by the newest id in the RSS feed.
 */
@Injectable()
export class ConsultationsAdapter implements ProcurementSourceAdapter {
    readonly code = SourceCodes.CONSULTATIONS;
    readonly datasets = [DATASET];
    private readonly logger = new Logger(ConsultationsAdapter.name);
    private readonly baseUrl: string;
    private readonly publicUrl: string;
    private readonly xml = new XMLParser({ ignoreAttributes: false });

    constructor(
        private readonly http: SourceHttpClient,
        configService: ConfigService,
    ) {
        this.baseUrl = (configService.get<string>('CONSULTATIONS_BASE_URL') ?? 'https://cerpp.eprocurement.gov.gr/deliberationWebApi').replace(/\/$/, '');
        this.publicUrl = (configService.get<string>('CONSULTATIONS_PUBLIC_URL') ?? 'https://cerpp.eprocurement.gov.gr/deliberation').replace(/\/$/, '');
    }

    discover(): SourceDiscovery {
        return {
            code: this.code,
            name: 'Preliminary Market Consultations',
            method: IntegrationMethods.JSON_ENDPOINT,
            baseUrl: this.baseUrl,
            datasets: this.datasets,
            endpoints: [
                { method: 'GET', path: '/rss/deliberations', description: 'RSS feed of latest consultations (public)' },
                { method: 'GET', path: '/deliberation/{dbid}', description: 'Consultation detail JSON' },
                { method: 'GET', path: '/deliberation/{dbid}/articles', description: 'Consultation articles' },
                { method: 'GET', path: '/deliberationComment/deliberation/{dbid}', description: 'Public comments on a consultation' },
                { method: 'GET', path: '/file/invitation/{dbid}', description: 'Invitation PDF' },
            ],
            pagination: 'Sequential numeric ids; RSS provides the newest ids',
            rateLimit: 'No published limit; platform throttle applies',
            notes: ['Discovered by inspecting the public SPA bundle; POST /deliberation/search returns 500 for anonymous calls.', 'Comments are submitted through CAPTCHA; the public list is read on demand (never during bulk sync) via GET /deliberationComment/deliberation/{dbid}, without commenter emails.'],
        };
    }

    async authenticate(): Promise<void> {}

    async search(_dataset: string, _params: Record<string, unknown>, page: number): Promise<SourcePage<unknown>> {
        const ids = await this.latestIdsFromRss();
        const items = (await Promise.all(ids.map((id) => this.getDetails(String(id))))).filter(Boolean);
        return { items, page, totalPages: 1, totalItems: items.length };
    }

    async getDetails(sourceRecordId: string): Promise<DeliberationRecord | null> {
        try {
            const response = await this.http.request<DeliberationRecord>({ sourceCode: this.code, url: `${this.baseUrl}/deliberation/${encodeURIComponent(sourceRecordId)}`, retries: 2 });
            const data = response.data;
            return data && typeof data === 'object' && data.dbid ? data : null;
        } catch (error) {
            if (error instanceof SourceUnavailableError && (error.status === 404 || error.status === 400)) return null;
            throw error;
        }
    }

    /**
     * Public comments for one consultation. Moderated-out (rejected) and empty comments are skipped, and the
     * commenter's email address is deliberately dropped here so it can never be stored or shown.
     */
    async getComments(sourceRecordId: string): Promise<ConsultationCommentRecord[]> {
        const response = await this.http.request<DeliberationCommentRecord[]>({ sourceCode: this.code, url: `${this.baseUrl}/deliberationComment/deliberation/${encodeURIComponent(sourceRecordId)}`, retries: 2 });
        const rows = Array.isArray(response.data) ? response.data : [];
        return rows
            .filter((r) => r && Number.isInteger(r.comDbId) && !r.isRejected && r.comComment?.trim())
            .map((r) => ({
                sourceCommentId: r.comDbId,
                authorName: r.comName?.trim() || null,
                title: r.comTitle?.trim() || null,
                body: r.comComment!.trim(),
                postedAt: parseSourceDate(r.postedDate),
            }));
    }

    getDocuments(raw: unknown): NormalizedDocument[] {
        const r = raw as DeliberationRecord;
        const publishedAt = parseSourceDate(r.publicationDate);
        const docs: NormalizedDocument[] = [];
        if (r.hasInvitationFile) {
            docs.push({ name: r.invitationFileName || 'Invitation', sourceUrl: `${this.baseUrl}/file/invitation/${r.dbid}`, documentType: 'INVITATION', publishedAt, mimeType: 'application/pdf' });
        }
        return docs;
    }

    normalize(_dataset: string, raw: unknown): NormalizedRecord | null {
        const r = raw as DeliberationRecord;
        if (!r?.dbid || r.confidential) return null;
        const commentDeadline = parseSourceDate(r.endDate);
        const text = `${r.title ?? ''}\n${r.description ?? ''}`;
        const status = commentDeadline ? (commentDeadline > new Date() ? ConsultationStatus.OPEN : ConsultationStatus.CLOSED) : ConsultationStatus.UNKNOWN;

        const consultation: NormalizedConsultation = {
            kind: 'consultation',
            dataset: DATASET,
            sourceRecordId: String(r.dbid),
            sourceUrl: `${this.baseUrl}/deliberation/${r.dbid}`,
            officialUrl: `${this.publicUrl}/#/deliberation/public/view/${r.dbid}`,
            referenceNumber: r.referenceNumber ?? null,
            title: r.title?.trim() || `Consultation ${r.dbid}`,
            description: r.description ?? null,
            status,
            authorityName: r.aahtName ?? null,
            authority: r.aahtName
                ? { externalKey: r.organization ?? null, vatNumber: null, name: r.aahtName, authorityType: null, activity: null, nutsCode: null, city: null, postalCode: null }
                : null,
            publishedAt: parseSourceDate(r.publicationDate),
            sourceUpdatedAt: parseSourceDate(r.lastUpdateDate),
            commentDeadline,
            cpvCodes: extractCpvCodes(text),
            estimatedValue: extractAmount(r.title ?? ''),
            consultationType: r.type !== null && r.type !== undefined ? String(r.type) : null,
            nutsCode: null,
            relatedReferences: [],
            documents: this.getDocuments(r),
            raw: { ...r, description: undefined },
        };
        return consultation;
    }

    async *getUpdates(dataset: string, checkpoint: SyncCheckpointState, context: SyncContext): AsyncGenerator<SourceBatch> {
        const latestIds = await this.latestIdsFromRss();
        const newest = latestIds.length ? Math.max(...latestIds) : null;
        const lastId = Number(checkpoint.sourceCursor?.last_id ?? 0) || null;
        if (!newest && !lastId) return;

        let nextId = lastId ? lastId + 1 : Math.max(1, (newest ?? 0) - INITIAL_ID_WINDOW);
        const upperBound = newest ?? nextId + MAX_CONSECUTIVE_MISSES;
        let misses = 0;
        let requests = 0;
        let highestSeen = lastId ?? 0;
        const budget = context.maxPages * BATCH_SIZE;

        while (requests < budget && (nextId <= upperBound || misses < MAX_CONSECUTIVE_MISSES)) {
            if (context.signal?.aborted) return;
            const records: NormalizedRecord[] = [];
            let fetched = 0;

            for (let i = 0; i < BATCH_SIZE && requests < budget; i++, nextId++) {
                requests++;
                const raw = await this.getDetails(String(nextId));
                if (!raw) {
                    misses++;
                    if (nextId > upperBound && misses >= MAX_CONSECUTIVE_MISSES) break;
                    continue;
                }
                misses = 0;
                fetched++;
                highestSeen = Math.max(highestSeen, raw.dbid);
                const normalized = this.normalize(dataset, raw);
                if (normalized) records.push(normalized);
            }

            yield {
                dataset,
                records,
                fetched,
                checkpoint: { lastSourceDate: new Date(), sourceCursor: { last_id: highestSeen || nextId - 1 } },
            };

            if (nextId > upperBound && misses >= MAX_CONSECUTIVE_MISSES) return;
        }
    }

    /** Re-reads specific consultations (used to refresh still-open ones). */
    async refresh(ids: string[]): Promise<NormalizedRecord[]> {
        const out: NormalizedRecord[] = [];
        for (const id of ids) {
            const raw = await this.getDetails(id);
            const normalized = raw && this.normalize(DATASET, raw);
            if (normalized) out.push(normalized);
        }
        return out;
    }

    async healthCheck(): Promise<HealthCheckResult> {
        const started = Date.now();
        try {
            const ids = await this.latestIdsFromRss();
            const ms = Date.now() - started;
            if (!ids.length) return { health: SourceHealth.DEGRADED, responseMs: ms, message: 'RSS feed returned no items' };
            return { health: ms > 10_000 ? SourceHealth.DEGRADED : SourceHealth.ONLINE, responseMs: ms, message: null };
        } catch (error) {
            return { health: SourceHealth.OFFLINE, responseMs: Date.now() - started, message: error.message };
        }
    }

    private async latestIdsFromRss(): Promise<number[]> {
        const response = await this.http.request<string>({
            sourceCode: this.code,
            url: `${this.baseUrl}/rss/deliberations`,
            responseType: 'text',
            headers: { Accept: 'application/rss+xml, application/xml' },
        });
        const feed = this.xml.parse(String(response.data ?? ''));
        const items = feed?.rss?.channel?.item;
        const list = Array.isArray(items) ? items : items ? [items] : [];
        return list
            .map((item: any) => Number(String(item.link ?? '').match(/\/view\/(\d+)/)?.[1]))
            .filter((n: number) => Number.isFinite(n) && n > 0);
    }
}
