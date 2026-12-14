import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { DocumentTextStatus, Language, Prisma } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { DocumentJobNames, Queues } from '@/core/queues/queues.constants';
import { SourceHttpClient } from '@/integrations/procurement/http/source-http.client';
import { extractEsidisSystemNumber } from '@/integrations/procurement/mappings/procurement-mappings';
import { ProcurementAiService, AiCallContext } from '@/modules/ai/procurement-ai.service';
import { PromptVersions } from '@/modules/ai/prompts/prompts';
import { sha256 } from '@/shared/utils/text/hash.utils';
import { normalizeText, tokenize } from '@/shared/utils/text/text.utils';

// pdf-parse's index runs a debug harness on import; load the library entry directly.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const pdfParse: (data: Buffer, options?: { pagerender?: (page: any) => Promise<string>; max?: number }) => Promise<{ numpages: number; text: string }> = require('pdf-parse/lib/pdf-parse.js');

const MAX_DOWNLOAD_BYTES = 25 * 1024 * 1024;
const CHUNK_CHARS = 1800;
const MAX_PAGES = 400;

export interface RetrievedChunk {
    document_id: string;
    document_name: string;
    chunk_index: number;
    page_from: number | null;
    page_to: number | null;
    content: string;
}

/**
 * Public procurement documents: metadata, PDF download + per-page text extraction,
 * chunking with page markers (so AI answers can cite pages), keyword retrieval and
 * AI document analysis / Q&A. Extraction runs in a background queue; unchanged
 * documents (same content hash) are never re-analyzed.
 */
@Injectable()
export class DocumentsService {
    private readonly logger = new Logger(DocumentsService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly http: SourceHttpClient,
        private readonly ai: ProcurementAiService,
        @InjectQueue(Queues.DOCUMENTS) private readonly queue: Queue,
    ) {}

    listForOpportunity(opportunityId: string) {
        return this.prisma.procurementDocument.findMany({
            where: { opportunity_id: opportunityId },
            select: { id: true, name: true, document_type: true, source_url: true, source_code: true, published_at: true, retrieved_at: true, text_status: true, text_error: true, page_count: true, size_bytes: true, analyses: { orderBy: { generated_at: 'desc' } } },
            orderBy: [{ published_at: 'desc' }, { created_at: 'asc' }],
        });
    }

    async queueExtraction(documentId: string) {
        const doc = await this.get(documentId);
        if (doc.text_status === DocumentTextStatus.EXTRACTED) return { status: doc.text_status };
        await this.prisma.procurementDocument.update({ where: { id: documentId }, data: { text_status: DocumentTextStatus.PENDING, text_error: null } });
        await this.queue.add(DocumentJobNames.EXTRACT_TEXT, { documentId }, { jobId: `extract-${documentId}-${Date.now()}`, attempts: 2 });
        return { status: DocumentTextStatus.PENDING };
    }

    /** Proxies the official file so the app can preview it inline (sources often force a download). */
    async getFile(documentId: string): Promise<{ body: Buffer; contentType: string; filename: string }> {
        const doc = await this.get(documentId);
        const response = await this.http.request<ArrayBuffer>({
            sourceCode: doc.source_code,
            url: doc.source_url,
            responseType: 'arraybuffer',
            maxContentLength: MAX_DOWNLOAD_BYTES,
            timeout: 90_000,
            retries: 1,
        });
        const body = Buffer.from(response.data);
        const header = String(response.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
        const sniffed = this.sniffMime(body);
        const contentType = sniffed ?? (header && header !== 'application/octet-stream' ? header : doc.mime_type || 'application/octet-stream');
        return { body, contentType, filename: doc.name };
    }

    /**
     * Fetches an official-portal URL for in-app preview. Only government hosts are allowed
     * (also on every redirect) so this cannot be used as an open proxy. HTML pages are not
     * proxied: the caller gets `kind: 'page'` and should open the original URL instead.
     */
    async previewExternal(rawUrl: string): Promise<{ kind: 'page' } | { kind: 'file'; body: Buffer; contentType: string; filename: string }> {
        const url = this.assertAllowedUrl(rawUrl);
        const response = await this.http.request<ArrayBuffer>({
            sourceCode: 'PREVIEW',
            url: url.toString(),
            responseType: 'arraybuffer',
            maxContentLength: MAX_DOWNLOAD_BYTES,
            timeout: 60_000,
            retries: 1,
            headers: { Accept: '*/*' },
            maxRedirects: 5,
            beforeRedirect: (options: { hostname?: string; protocol?: string }) => {
                this.assertAllowedUrl(`${options.protocol ?? 'https:'}//${options.hostname ?? ''}/`);
            },
        } as Parameters<SourceHttpClient['request']>[0]);
        const body = Buffer.from(response.data);
        const header = String(response.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
        const sniffed = this.sniffMime(body);
        if (!sniffed && (header.includes('html') || /^\s*<(!doctype html|html)/i.test(body.subarray(0, 200).toString()))) return { kind: 'page' };
        const contentType = sniffed ?? (header && header !== 'application/octet-stream' ? header : 'application/octet-stream');
        const disposition = String(response.headers['content-disposition'] ?? '');
        const match = /filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i.exec(disposition);
        const filename = match ? decodeURIComponent(match[1] ?? match[2]) : decodeURIComponent(url.pathname.split('/').pop() || 'document');
        return { kind: 'file', body, contentType, filename };
    }

    private assertAllowedUrl(raw: string): URL {
        let url: URL;
        try {
            url = new URL(raw);
        } catch {
            throw new BadRequestException('Invalid URL');
        }
        const host = url.hostname.toLowerCase();
        const extra = (process.env.PREVIEW_ALLOWED_HOSTS ?? '').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
        const allowed = host.endsWith('.gov.gr') || host === 'gov.gr' || extra.some((h) => host === h || host.endsWith(`.${h}`));
        if (!['http:', 'https:'].includes(url.protocol) || !allowed) throw new BadRequestException('Previews are only available for official government sources');
        return url;
    }

    private sniffMime(buf: Buffer): string | null {
        const head = buf.subarray(0, 8);
        if (head.subarray(0, 5).toString() === '%PDF-') return 'application/pdf';
        if (head[0] === 0x89 && head.subarray(1, 4).toString() === 'PNG') return 'image/png';
        if (head[0] === 0xff && head[1] === 0xd8) return 'image/jpeg';
        if (head.subarray(0, 4).toString() === 'GIF8') return 'image/gif';
        return null;
    }

    /** Downloads and extracts text. Safe to call repeatedly (idempotent per content hash). */
    async extract(documentId: string): Promise<DocumentTextStatus> {
        const doc = await this.get(documentId);
        if (doc.text_status === DocumentTextStatus.EXTRACTED) return doc.text_status;
        await this.prisma.procurementDocument.update({ where: { id: documentId }, data: { text_status: DocumentTextStatus.PROCESSING } });

        try {
            const response = await this.http.request<ArrayBuffer>({
                sourceCode: doc.source_code,
                url: doc.source_url,
                responseType: 'arraybuffer',
                maxContentLength: MAX_DOWNLOAD_BYTES,
                timeout: 90_000,
                headers: { Accept: 'application/pdf,*/*' },
                retries: 2,
            });
            const buffer = Buffer.from(response.data);
            const contentType = String(response.headers['content-type'] ?? doc.mime_type ?? '');
            const isPdf = contentType.includes('pdf') || buffer.subarray(0, 5).toString() === '%PDF-';
            if (!isPdf) {
                await this.prisma.procurementDocument.update({ where: { id: documentId }, data: { text_status: DocumentTextStatus.UNSUPPORTED, text_error: `Unsupported content type: ${contentType || 'unknown'}`, mime_type: contentType || null, size_bytes: buffer.length } });
                return DocumentTextStatus.UNSUPPORTED;
            }

            const pages: string[] = [];
            const parsed = await pdfParse(buffer, {
                max: MAX_PAGES,
                pagerender: async (page: any) => {
                    const content = await page.getTextContent({ normalizeWhitespace: true });
                    const text = content.items.map((i: any) => i.str).join(' ').replace(/\s+/g, ' ').trim();
                    pages[page.pageIndex] = text;
                    return text;
                },
            });

            const chunks = this.chunk(pages);
            const hash = sha256(buffer);
            await this.prisma.$transaction([
                this.prisma.documentChunk.deleteMany({ where: { document_id: documentId } }),
                this.prisma.documentChunk.createMany({ data: chunks.map((c, i) => ({ document_id: documentId, chunk_index: i, page_from: c.pageFrom, page_to: c.pageTo, content: c.content, token_count: Math.ceil(c.content.length / 4) })) }),
                this.prisma.procurementDocument.update({
                    where: { id: documentId },
                    data: {
                        text_status: chunks.length ? DocumentTextStatus.EXTRACTED : DocumentTextStatus.FAILED,
                        text_error: chunks.length ? null : 'No extractable text (the PDF may be scanned images)',
                        text_extracted_at: new Date(),
                        page_count: parsed.numpages,
                        size_bytes: buffer.length,
                        content_hash: hash,
                        mime_type: 'application/pdf',
                    },
                }),
            ]);
            if (chunks.length && doc.opportunity_id) await this.backfillSystemNumber(doc.opportunity_id, pages);
            return chunks.length ? DocumentTextStatus.EXTRACTED : DocumentTextStatus.FAILED;
        } catch (error) {
            this.logger.warn(`Extraction failed for ${documentId}: ${error.message}`);
            await this.prisma.procurementDocument.update({ where: { id: documentId }, data: { text_status: DocumentTextStatus.FAILED, text_error: String(error.message).slice(0, 500) } });
            return DocumentTextStatus.FAILED;
        }
    }

    /** Ensures up to `max` documents of an opportunity are extracted (inline, bounded). */
    async ensureExtracted(opportunityId: string, max = 2) {
        const docs = await this.prisma.procurementDocument.findMany({
            where: { opportunity_id: opportunityId, text_status: { in: [DocumentTextStatus.PENDING, DocumentTextStatus.PROCESSING] } },
            orderBy: { published_at: 'desc' },
            take: max,
            select: { id: true },
        });
        for (const d of docs) await this.extract(d.id);
    }

    /** Retrieves relevant chunks: keyword-ranked when a question is given, else document order. */
    async retrieve(where: { opportunityId?: string; documentId?: string }, question?: string, maxChars = 14_000): Promise<RetrievedChunk[]> {
        const chunks = await this.prisma.documentChunk.findMany({
            where: { document: { ...(where.opportunityId && { opportunity_id: where.opportunityId }), ...(where.documentId && { id: where.documentId }), text_status: DocumentTextStatus.EXTRACTED } },
            select: { document_id: true, chunk_index: true, page_from: true, page_to: true, content: true, document: { select: { name: true } } },
            orderBy: [{ document_id: 'asc' }, { chunk_index: 'asc' }],
            take: 600,
        });

        let ranked = chunks;
        if (question) {
            const terms = Array.from(new Set(tokenize(question)));
            ranked = chunks
                .map((c) => {
                    const text = normalizeText(c.content);
                    return { c, score: terms.reduce((s, t) => s + (text.includes(t) ? 1 : 0), 0) };
                })
                .sort((a, b) => b.score - a.score || a.c.chunk_index - b.c.chunk_index)
                .map((x) => x.c);
        }

        const out: RetrievedChunk[] = [];
        let used = 0;
        for (const c of ranked) {
            if (used + c.content.length > maxChars) break;
            used += c.content.length;
            out.push({ document_id: c.document_id, document_name: c.document.name, chunk_index: c.chunk_index, page_from: c.page_from, page_to: c.page_to, content: c.content });
        }
        return question ? out.sort((a, b) => (a.document_id === b.document_id ? a.chunk_index - b.chunk_index : a.document_id.localeCompare(b.document_id))) : out;
    }

    /** Formats chunks for prompts, numbering documents so the model can cite "Document N, p.X". */
    formatChunks(chunks: RetrievedChunk[]): string {
        const docIndex = new Map<string, number>();
        return chunks
            .map((c) => {
                if (!docIndex.has(c.document_id)) docIndex.set(c.document_id, docIndex.size + 1);
                return `[Document ${docIndex.get(c.document_id)}: ${c.document_name}]\n${c.content}`;
            })
            .join('\n\n');
    }

    async analyze(documentId: string, ctx: AiCallContext, force = false, requestedLanguage?: Language) {
        const language = await this.ai.resolveLanguage(ctx.userId, requestedLanguage);
        const doc = await this.get(documentId);
        if (doc.text_status !== DocumentTextStatus.EXTRACTED) {
            const status = await this.extract(documentId);
            if (status !== DocumentTextStatus.EXTRACTED) throw new BadRequestException('Document text is not available for analysis');
        }
        const fresh = await this.get(documentId);
        const version = fresh.content_hash ?? 'unknown';
        if (!force) {
            const existing = await this.prisma.documentAnalysis.findUnique({ where: { document_id_language_source_data_version_prompt_version: { document_id: documentId, language, source_data_version: version, prompt_version: PromptVersions.DOCUMENT } } });
            if (existing) return existing;
        }
        const chunks = await this.retrieve({ documentId }, undefined, 22_000);
        const result = await this.ai.analyzeDocument(`Document: ${fresh.name} (${fresh.page_count ?? '?'} pages)\n\n${this.formatChunks(chunks)}`, { ...ctx, language });
        return this.prisma.documentAnalysis.upsert({
            where: { document_id_language_source_data_version_prompt_version: { document_id: documentId, language, source_data_version: version, prompt_version: result.promptVersion } },
            create: { document_id: documentId, language, content: result.output as unknown as Prisma.InputJsonValue, model: result.model, prompt_version: result.promptVersion, source_data_version: version, generated_at: result.generatedAt },
            update: { content: result.output as unknown as Prisma.InputJsonValue, model: result.model, generated_at: result.generatedAt },
        });
    }

    async ask(opportunityId: string, question: string, ctx: AiCallContext, documentId?: string, requestedLanguage?: Language) {
        const language = await this.ai.resolveLanguage(ctx.userId, requestedLanguage);
        if (documentId) {
            const doc = await this.get(documentId);
            if (doc.opportunity_id !== opportunityId) throw new NotFoundException('Document not found for this opportunity');
            if (doc.text_status !== DocumentTextStatus.EXTRACTED) await this.extract(documentId);
        } else {
            await this.ensureExtracted(opportunityId, 2);
        }
        const chunks = await this.retrieve({ opportunityId, documentId }, question, 12_000);
        if (!chunks.length) {
            return {
                answer: language === Language.el ? 'Δεν υπάρχουν δεδομένα — δεν έχει εξαχθεί ακόμη κείμενο εγγράφων για αυτόν τον διαγωνισμό.' : 'Data unavailable — no extracted document text exists for this opportunity yet.',
                references: [],
                found_in_document: false,
                generated_by_ai: false,
                language,
            };
        }
        const result = await this.ai.answerDocumentQuestion(`Question: ${question}\n\nExcerpts:\n${this.formatChunks(chunks)}`, { ...ctx, language });
        return { ...result.output, language, generated_by_ai: true, model: result.model, generated_at: result.generatedAt, documents: Array.from(new Set(chunks.map((c) => c.document_id))) };
    }

    /**
     * KIMDIS omits `systemicNumbers` on some notices; the tender documents usually state the
     * ΕΣΗΔΗΣ Α/Α, which suppliers need to find the tender after logging in to ΕΣΗΔΗΣ.
     */
    private async backfillSystemNumber(opportunityId: string, pages: string[]) {
        const systemNumber = pages.map((p) => extractEsidisSystemNumber(p)).find(Boolean);
        if (!systemNumber) return;
        const updated = await this.prisma.opportunity.updateMany({ where: { id: opportunityId, procedure_number: null }, data: { procedure_number: systemNumber } });
        if (updated.count) this.logger.log(`ΕΣΗΔΗΣ system number ${systemNumber} found in documents of opportunity ${opportunityId}`);
    }

    private async get(id: string) {
        const doc = await this.prisma.procurementDocument.findUnique({ where: { id } });
        if (!doc) throw new NotFoundException('Document not found');
        return doc;
    }

    private chunk(pages: string[]): { content: string; pageFrom: number; pageTo: number }[] {
        const chunks: { content: string; pageFrom: number; pageTo: number }[] = [];
        let buffer = '';
        let from = 1;
        pages.forEach((text, index) => {
            const page = index + 1;
            if (!text) return;
            const segment = `[p.${page}] ${text}`;
            if (buffer && buffer.length + segment.length > CHUNK_CHARS) {
                chunks.push({ content: buffer, pageFrom: from, pageTo: page - 1 || from });
                buffer = '';
            }
            if (!buffer) from = page;
            if (segment.length > CHUNK_CHARS * 1.5) {
                for (let i = 0; i < segment.length; i += CHUNK_CHARS) chunks.push({ content: i === 0 ? segment.slice(0, CHUNK_CHARS) : `[p.${page}] ${segment.slice(i, i + CHUNK_CHARS)}`, pageFrom: page, pageTo: page });
                return;
            }
            buffer = buffer ? `${buffer}\n${segment}` : segment;
        });
        if (buffer) chunks.push({ content: buffer, pageFrom: from, pageTo: pages.length });
        return chunks;
    }
}
