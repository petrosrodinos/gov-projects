import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SourceHealth } from 'generated/prisma';
import { extractCpvCodes } from '@/shared/utils/text/text.utils';
import { SourceHttpClient, SourceUnavailableError } from '../../http/source-http.client';
import {
    EnrichmentSourceAdapter,
    HealthCheckResult,
    IntegrationMethods,
    OpportunityEnrichment,
    SourceCode,
    SourceCodes,
    SourceDiscovery,
} from '../../interfaces/procurement-source.interface';
import { parseGreekDate, parseGreekNumber } from '../../mappings/procurement-mappings';
import { EsidisFields, parseEsidisPage } from './esidis.parser';

export class SourceStructureChangedError extends SourceUnavailableError {
    constructor(sourceCode: string, endpoint: string) {
        super(sourceCode, 'Page structure not recognized — source layout may have changed', undefined, endpoint);
        this.name = 'SourceStructureChangedError';
    }
}

/**
 * ESIDIS (ΕΣΗΔΗΣ) adapters. The public search UI is Oracle ADF (stateful, no JSON API),
 * but each portal exposes a documented-by-WADL REST resource
 * `GET {base}/resources/search/{systemNumber}` that resolves to the official tender
 * summary page. Tenders are discovered through KIMDIS notices (every procurement must be
 * published there; notices carry the ESIDIS system number) and enriched here — no
 * crawling of the stateful search UI is needed.
 */
abstract class EsidisBaseAdapter implements EnrichmentSourceAdapter {
    abstract readonly code: SourceCode;
    protected abstract readonly name: string;
    protected readonly logger = new Logger(this.constructor.name);

    constructor(
        protected readonly http: SourceHttpClient,
        protected readonly baseUrl: string,
        /** A known-public system number used for health checks. */
        private readonly healthProbeId: string,
    ) {}

    discover(): SourceDiscovery {
        return {
            code: this.code,
            name: this.name,
            method: IntegrationMethods.STRUCTURED_PAGE,
            baseUrl: this.baseUrl,
            datasets: ['tender'],
            endpoints: [
                { method: 'GET', path: '/resources/application.wadl', description: 'Jersey WADL listing public resources' },
                { method: 'GET', path: '/resources/search/{systemNumber}', description: '303 → official tender summary page (label/value fields)' },
            ],
            pagination: 'n/a — per-tender lookup by system number (from KIMDIS notices)',
            rateLimit: 'No published limit; platform throttle applies',
            notes: [
                'Search UI (faces/active_search_main.jspx) is a stateful ADF app without JSON endpoints; it is not crawled.',
                'Restricted (invite-only) procedures return a "no such procedure" page and are skipped.',
            ],
        };
    }

    officialUrl(systemNumber: string): string {
        return `${this.baseUrl}/resources/search/${encodeURIComponent(systemNumber)}`;
    }

    async enrich(systemNumber: string): Promise<OpportunityEnrichment | null> {
        if (!/^\d{3,10}$/.test(systemNumber)) return null;
        const url = this.officialUrl(systemNumber);
        const response = await this.http.request<string>({
            sourceCode: this.code,
            url,
            responseType: 'text',
            maxRedirects: 5,
            headers: { Accept: 'text/html,application/xhtml+xml' },
        });

        const parsed = parseEsidisPage(String(response.data ?? ''));
        if (parsed.status === 'not_found') return null;
        if (parsed.status === 'unrecognized') throw new SourceStructureChangedError(this.code, url);

        const f = parsed.fields;
        return {
            sourceRecordId: systemNumber,
            officialUrl: url,
            title: f[EsidisFields.TITLE] || f[EsidisFields.SHORT_TITLE] || null,
            authorityName: f[EsidisFields.AUTHORITY]?.replace(/(,\s*-)+$/, '').trim() || null,
            cpvCodes: extractCpvCodes(f[EsidisFields.CPV]),
            estimatedValue: parseGreekNumber(f[EsidisFields.BUDGET]),
            estimatedValueWithVat: parseGreekNumber(f[EsidisFields.BUDGET_WITH_VAT]),
            publishedAt: parseGreekDate(f[EsidisFields.PUBLISHED]),
            submissionDeadline: parseGreekDate(f[EsidisFields.DEADLINE]),
            awardValue: parseGreekNumber(f[EsidisFields.AWARD_AMOUNT]),
            fields: f,
        };
    }

    async healthCheck(): Promise<HealthCheckResult> {
        const started = Date.now();
        try {
            const response = await this.http.request<string>({ sourceCode: this.code, url: `${this.baseUrl}/resources/search/hello`, responseType: 'text', retries: 1 });
            const ms = Date.now() - started;
            if (!String(response.data).includes('Hello')) return { health: SourceHealth.DEGRADED, responseMs: ms, message: 'Unexpected health response' };
            if (this.healthProbeId) {
                try {
                    await this.enrich(this.healthProbeId);
                } catch (error) {
                    if (error instanceof SourceStructureChangedError) return { health: SourceHealth.DEGRADED, responseMs: ms, message: error.message };
                }
            }
            return { health: ms > 10_000 ? SourceHealth.DEGRADED : SourceHealth.ONLINE, responseMs: ms, message: null };
        } catch (error) {
            return { health: SourceHealth.OFFLINE, responseMs: Date.now() - started, message: error.message };
        }
    }
}

@Injectable()
export class EsidisServicesAdapter extends EsidisBaseAdapter {
    readonly code = SourceCodes.ESIDIS_SERVICES;
    protected readonly name = 'ESIDIS — Procurement & Services';

    constructor(http: SourceHttpClient, configService: ConfigService) {
        super(http, (configService.get<string>('ESIDIS_SERVICES_BASE_URL') ?? 'https://nepps-search.eprocurement.gov.gr/actSearch').replace(/\/$/, ''), '');
    }
}

@Injectable()
export class EsidisWorksAdapter extends EsidisBaseAdapter {
    readonly code = SourceCodes.ESIDIS_WORKS;
    protected readonly name = 'ESIDIS — Public Works';

    constructor(http: SourceHttpClient, configService: ConfigService) {
        super(http, (configService.get<string>('ESIDIS_WORKS_BASE_URL') ?? 'https://pwgopendata.eprocurement.gov.gr/actSearchErgwn').replace(/\/$/, ''), '');
    }
}

/** Maps KIMDIS `digitalPlatform` values to the ESIDIS portal that hosts the tender. */
export const esidisSourceForPlatform = (platform: string | null | undefined): SourceCode | null => {
    if (!platform) return null;
    if (/ΕΣΗΔΗΣ\s*ΠΥ|Προμήθειες|Υπηρεσίες/i.test(platform)) return SourceCodes.ESIDIS_SERVICES;
    if (/ΕΣΗΔΗΣ\s*ΔΕ|Δημόσια Έργα/i.test(platform)) return SourceCodes.ESIDIS_WORKS;
    return null;
};
