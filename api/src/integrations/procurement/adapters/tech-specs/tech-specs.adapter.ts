import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SourceHealth } from 'generated/prisma';
import { SourceHttpClient } from '../../http/source-http.client';
import { HealthCheckResult, IntegrationMethods, SourceCodes, SourceDiscovery } from '../../interfaces/procurement-source.interface';
import { toSegments } from '../esidis/esidis.parser';

export interface TechnicalSpecification {
    name: string;
    description: string | null;
    cpv: string | null;
    cpvDescription: string | null;
    year: string | null;
    version: string | null;
}

export interface TechSpecsResult {
    available: boolean;
    reason: string | null;
    items: TechnicalSpecification[];
    officialUrl: string;
}

/**
 * Unified Technical Specifications repository (ΕΤΠ). The page is an Oracle ADF table whose
 * rows are delivered only through partial-page-rendering postbacks bound to a server
 * session — there is no public JSON endpoint. Rather than simulate a browser session
 * against a government system, the adapter reports the repository as reachable and
 * returns "Data unavailable" for row-level data, linking users to the official page.
 * AI comparisons therefore rely on tender documents and user requirements.
 */
@Injectable()
export class TechSpecsAdapter {
    readonly code = SourceCodes.TECH_SPECS;
    private readonly url: string;

    constructor(
        private readonly http: SourceHttpClient,
        configService: ConfigService,
    ) {
        this.url = configService.get<string>('TECH_SPECS_URL') ?? 'https://nepps-search.eprocurement.gov.gr/techSpecs/faces/techSpecs_data.jspx';
    }

    discover(): SourceDiscovery {
        return {
            code: this.code,
            name: 'Technical Specifications Repository',
            method: IntegrationMethods.BROWSER,
            baseUrl: this.url,
            datasets: [],
            endpoints: [{ method: 'GET', path: '', description: 'ADF page; table rows require session-bound PPR postbacks' }],
            pagination: 'ADF table virtual scrolling (session-bound)',
            rateLimit: 'n/a',
            notes: ['No structured endpoint found; row data not imported. Users are linked to the official repository filtered by CPV.'],
        };
    }

    async search(cpv?: string): Promise<TechSpecsResult> {
        const response = await this.http.request<string>({ sourceCode: this.code, url: this.url, responseType: 'text', retries: 1, headers: { Accept: 'text/html' } });
        const segments = toSegments(String(response.data ?? ''));
        const headerIndex = segments.indexOf('Όνομα Ενιαίας Τεχνικής Προδιαγραφής');
        const items: TechnicalSpecification[] = [];

        // Rows are not server-rendered today; parse defensively in case that changes.
        if (headerIndex >= 0) {
            const rowStart = headerIndex + 8;
            for (let i = rowStart; i + 7 < segments.length && items.length < 200; i += 8) {
                const [name, description, code, cpvDescription, , , year, version] = segments.slice(i, i + 8);
                if (!/^\d{8}-\d$/.test(code ?? '')) break;
                if (cpv && !code.startsWith(cpv.split('-')[0].replace(/0+$/, ''))) continue;
                items.push({ name, description, cpv: code, cpvDescription, year, version });
            }
        }

        return {
            available: items.length > 0,
            reason: items.length ? null : 'The repository renders rows only inside an interactive session; no public structured data is available.',
            items,
            officialUrl: this.url,
        };
    }

    async healthCheck(): Promise<HealthCheckResult> {
        const started = Date.now();
        try {
            const response = await this.http.request<string>({ sourceCode: this.code, url: this.url, responseType: 'text', retries: 1, headers: { Accept: 'text/html' } });
            const ms = Date.now() - started;
            const reachable = String(response.data).includes('Τεχνικ');
            return {
                health: reachable ? SourceHealth.DEGRADED : SourceHealth.OFFLINE,
                responseMs: ms,
                message: reachable ? 'Reachable; row data requires an interactive session (not imported)' : 'Unexpected page content',
            };
        } catch (error) {
            return { health: SourceHealth.OFFLINE, responseMs: Date.now() - started, message: error.message };
        }
    }
}
