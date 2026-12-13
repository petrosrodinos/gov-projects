import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { HttpMethod, McpApiResult, McpAuthContext } from '../interfaces/mcp.interface';
import { McpTokenService } from './mcp-token.service';

export interface McpApiRequest {
    method: HttpMethod;
    path: string;
    query?: Record<string, unknown>;
    body?: unknown;
    organizationId?: string;
    file?: { field: string; content: Buffer; filename: string; mimeType: string };
}

/**
 * Calls the API on behalf of the MCP user over loopback HTTP. Going through the real HTTP stack
 * (instead of calling services directly) keeps one source of truth for authorization, org
 * membership/role checks, validation, throttling and audit logging.
 */
@Injectable()
export class McpApiClientService {
    private readonly logger = new Logger(McpApiClientService.name);
    private readonly baseUrl: string;

    constructor(
        config: ConfigService,
        private readonly tokens: McpTokenService,
    ) {
        const port = config.get('PORT') ?? process.env.PORT ?? 3000;
        this.baseUrl = (config.get<string>('MCP_INTERNAL_API_URL') || `http://127.0.0.1:${port}`).replace(/\/$/, '');
    }

    async request(auth: McpAuthContext, req: McpApiRequest): Promise<McpApiResult> {
        const url = new URL(`${this.baseUrl}/${req.path.replace(/^\//, '')}`);
        for (const [key, value] of Object.entries(req.query ?? {})) {
            if (value === undefined || value === null) continue;
            url.searchParams.set(key, serializeQueryValue(value));
        }

        const headers: Record<string, string> = {
            Authorization: `Bearer ${await this.tokens.internalAccessToken({ id: auth.userId, role: auth.role })}`,
            Accept: 'application/json, text/*;q=0.9, */*;q=0.8',
            'User-Agent': 'procurement-mcp/1.0',
        };
        if (req.organizationId) headers['X-Organization-Id'] = req.organizationId;
        if (auth.clientIp) headers['X-Forwarded-For'] = auth.clientIp;

        let body: BodyInit | undefined;
        if (req.file) {
            const form = new FormData();
            form.append(req.file.field, new Blob([new Uint8Array(req.file.content)], { type: req.file.mimeType }), req.file.filename);
            body = form;
        } else if (req.body !== undefined && req.method !== 'GET') {
            headers['Content-Type'] = 'application/json';
            body = JSON.stringify(req.body);
        }

        const started = Date.now();
        const res = await fetch(url, { method: req.method, headers, body });
        const contentType = res.headers.get('content-type') ?? '';
        this.logger.debug(`${req.method} ${url.pathname} -> ${res.status} (${Date.now() - started}ms)`);

        const filename = parseFilename(res.headers.get('content-disposition'));
        if (contentType.includes('application/json')) {
            const text = await res.text();
            return { ok: res.ok, status: res.status, contentType, body: text ? safeJson(text) : null, filename };
        }
        if (contentType.startsWith('text/') || contentType.includes('csv') || contentType.includes('markdown') || contentType.includes('xml')) {
            return { ok: res.ok, status: res.status, contentType, body: await res.text(), filename };
        }
        const buffer = Buffer.from(await res.arrayBuffer());
        return { ok: res.ok, status: res.status, contentType, body: null, binary: buffer.length ? buffer : undefined, filename };
    }
}

const serializeQueryValue = (value: unknown): string => {
    if (Array.isArray(value)) return value.map(String).join(',');
    if (value instanceof Date) return value.toISOString();
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
};

const safeJson = (text: string): unknown => {
    try {
        return JSON.parse(text);
    } catch {
        return text;
    }
};

const parseFilename = (disposition: string | null): string | undefined => {
    if (!disposition) return undefined;
    const star = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
    if (star) return decodeURIComponent(star[1]);
    const plain = /filename="?([^";]+)"?/i.exec(disposition);
    return plain?.[1];
};
