import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SourceHealth } from 'generated/prisma';
import { SourceHttpClient } from '../../http/source-http.client';
import { HealthCheckResult, IntegrationMethods, NormalizedCpv, SourceCodes, SourceDiscovery } from '../../interfaces/procurement-source.interface';

interface CpvTreeNode {
    id: number;
    parentId: number | null;
    cpvCode: string;
    cpvDescription: string;
    cpvCategory?: string | null;
    children?: CpvTreeNode[];
}

interface CpvApiResponse<T> {
    status: number;
    message: string;
    response: T;
}

/**
 * CPV reference data from the official CPV service (cerpp.eprocurement.gov.gr/cpv),
 * backed by the public `CpvWebApi` JSON API used by its React app.
 * GET /cpv/main/tree/{LANG} returns the complete hierarchy.
 */
@Injectable()
export class CpvAdapter {
    readonly code = SourceCodes.CPV;
    private readonly baseUrl: string;

    constructor(
        private readonly http: SourceHttpClient,
        configService: ConfigService,
    ) {
        this.baseUrl = (configService.get<string>('CPV_BASE_URL') ?? 'https://cerpp.eprocurement.gov.gr/CpvWebApi').replace(/\/$/, '');
    }

    discover(): SourceDiscovery {
        return {
            code: this.code,
            name: 'CPV Service',
            method: IntegrationMethods.JSON_ENDPOINT,
            baseUrl: this.baseUrl,
            datasets: ['cpv'],
            endpoints: [
                { method: 'GET', path: '/cpv/languages', description: 'Available languages' },
                { method: 'GET', path: '/cpv/main/tree/{LANG}', description: 'Full CPV hierarchy in a language' },
                { method: 'POST', path: '/cpv/main/search/{LANG}', description: 'Lookup by list of CPV codes' },
            ],
            pagination: 'none (full tree)',
            rateLimit: 'No published limit; fetched at most weekly',
            notes: ['Discovered from the public CPV React app bundle.'],
        };
    }

    /** Full CPV list merged across Greek and English trees. */
    async fetchAll(): Promise<NormalizedCpv[]> {
        const [el, en] = await Promise.all([this.fetchTree('EL'), this.fetchTree('EN')]);
        const english = new Map<string, string>();
        this.flatten(en).forEach((n) => english.set(n.node.cpvCode, n.node.cpvDescription));

        return this.flatten(el).map(({ node, parent, depth }) => ({
            code: node.cpvCode,
            digits: node.cpvCode.split('-')[0],
            parentCode: parent?.cpvCode ?? null,
            level: depth,
            descriptionEl: node.cpvDescription,
            descriptionEn: english.get(node.cpvCode) ?? null,
            category: node.cpvCategory ?? null,
        }));
    }

    async healthCheck(): Promise<HealthCheckResult> {
        const started = Date.now();
        try {
            const response = await this.http.request<CpvApiResponse<unknown[]>>({ sourceCode: this.code, url: `${this.baseUrl}/cpv/languages`, retries: 1 });
            const ms = Date.now() - started;
            const ok = Array.isArray(response.data?.response);
            return { health: ok ? SourceHealth.ONLINE : SourceHealth.DEGRADED, responseMs: ms, message: ok ? null : 'Unexpected response' };
        } catch (error) {
            return { health: SourceHealth.OFFLINE, responseMs: Date.now() - started, message: error.message };
        }
    }

    private async fetchTree(lang: string): Promise<CpvTreeNode[]> {
        const response = await this.http.request<CpvApiResponse<CpvTreeNode[]>>({ sourceCode: this.code, url: `${this.baseUrl}/cpv/main/tree/${lang}`, timeout: 120_000 });
        if (!Array.isArray(response.data?.response)) throw new Error(`CPV tree (${lang}) returned unexpected payload`);
        return response.data.response;
    }

    private flatten(nodes: CpvTreeNode[], parent: CpvTreeNode | null = null, depth = 1): { node: CpvTreeNode; parent: CpvTreeNode | null; depth: number }[] {
        return nodes.flatMap((node) => [{ node, parent, depth }, ...this.flatten(node.children ?? [], node, depth + 1)]);
    }
}
