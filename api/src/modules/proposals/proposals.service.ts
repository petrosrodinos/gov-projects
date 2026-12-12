import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AnalysisKind, DocumentType, Language, OrgRole, Prisma, ProposalStatus } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { GcsService } from '@/integrations/storage/gcs/services/gcs.service';
import { OrgContext, hasOrgRole } from '@/shared/interfaces/org-context.interface';
import { paginate, skipTake } from '@/shared/utils/pagination/pagination.utils';
import { ProcurementAiService } from '@/modules/ai/procurement-ai.service';
import { AI_DISCLAIMER, formatOpportunity, formatOrganization } from '@/modules/ai/utils/ai-context.utils';
import { ProposalSectionKey, ProposalSectionKeys } from '@/modules/ai/schemas/ai-output.schemas';
import { AuditActions, AuditService } from '@/modules/audit/audit.service';
import { AnalysisService } from '@/modules/intelligence/analysis.service';
import { ComparablesService } from '@/modules/intelligence/comparables.service';
import { CreateProposalDto, ProposalQueryType, SaveProposalVersionDto, UpdateProposalDto } from './dto/proposal.dto';
import { buildDocx, buildPdf } from './utils/proposal-export.utils';

export const PROPOSAL_EXPORT_FORMATS = ['markdown', 'html', 'pdf', 'docx'] as const;
export type ProposalExportFormat = (typeof PROPOSAL_EXPORT_FORMATS)[number];

export interface ProposalSection {
    key: ProposalSectionKey;
    title: string;
    content: string;
    generated_by_ai: boolean;
    approved: boolean;
    model?: string;
    generated_at?: string;
}

export const SECTION_TITLES: Record<Language, Record<ProposalSectionKey, string>> = {
    en: {
        executive_summary: 'Executive summary',
        understanding_of_requirements: 'Understanding of requirements',
        proposed_solution: 'Proposed solution',
        methodology: 'Methodology',
        implementation_plan: 'Implementation plan',
        timeline: 'Timeline',
        deliverables: 'Deliverables',
        team: 'Team',
        support: 'Support',
        assumptions: 'Assumptions',
        pricing: 'Pricing',
    },
    el: {
        executive_summary: 'Συνοπτική παρουσίαση',
        understanding_of_requirements: 'Κατανόηση των απαιτήσεων',
        proposed_solution: 'Προτεινόμενη λύση',
        methodology: 'Μεθοδολογία',
        implementation_plan: 'Σχέδιο υλοποίησης',
        timeline: 'Χρονοδιάγραμμα',
        deliverables: 'Παραδοτέα',
        team: 'Ομάδα έργου',
        support: 'Υποστήριξη',
        assumptions: 'Παραδοχές',
        pricing: 'Τιμολόγηση',
    },
};

const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;
const USER_SELECT = { id: true, full_name: true, email: true } as const;

/** Proposal workspace (spec §25, §54): AI drafts, manual editing, versions, pricing, export. */
@Injectable()
export class ProposalsService {
    private readonly logger = new Logger(ProposalsService.name);
    private readonly storageConfigured: boolean;

    constructor(
        private readonly prisma: PrismaService,
        private readonly ai: ProcurementAiService,
        private readonly analysis: AnalysisService,
        private readonly comparables: ComparablesService,
        private readonly audit: AuditService,
        private readonly gcs: GcsService,
        configService: ConfigService,
    ) {
        this.storageConfigured = !!configService.get('GCS_BUCKET_NAME') && !!(configService.get('GCS_CREDENTIALS_JSON_BASE64') || configService.get('GCS_CREDENTIALS'));
    }

    async list(orgId: string, q: ProposalQueryType) {
        const where: Prisma.ProposalWhereInput = { organization_id: orgId, ...(q.status && { status: q.status }), ...(q.opportunity_id && { opportunity_id: q.opportunity_id }) };
        const [items, total] = await Promise.all([
            this.prisma.proposal.findMany({
                where,
                orderBy: { updated_at: 'desc' },
                ...skipTake(q.page, q.limit),
                include: { created_by: { select: USER_SELECT }, opportunity: { select: { id: true, title: true, status: true, submission_deadline: true, estimated_value: true } } },
            }),
            this.prisma.proposal.count({ where }),
        ]);
        return paginate(items, total, q.page, q.limit);
    }

    async create(org: OrgContext, userId: string, dto: CreateProposalDto) {
        this.assertMember(org);
        const opp = await this.prisma.opportunity.findUnique({ where: { id: dto.opportunity_id }, include: { authority: { select: { name: true, authority_type: true } } } });
        if (!opp) throw new NotFoundException('Opportunity not found');

        const latestPrice = await this.prisma.priceAnalysis.findFirst({ where: { organization_id: org.id, opportunity_id: opp.id }, orderBy: { generated_at: 'desc' } });
        const price = latestPrice?.override_price ?? latestPrice?.recommended_price ?? null;
        const language = await this.ai.resolveLanguage(userId, dto.language);
        const sections = dto.generate ? await this.generateSections(org.id, userId, opp, price, language) : this.emptySections(language);

        const proposal = await this.prisma.$transaction(async (tx) => {
            const created = await tx.proposal.create({
                data: { organization_id: org.id, opportunity_id: opp.id, project_id: dto.project_id, created_by_id: userId, title: dto.title?.trim() || `${language === Language.el ? 'Προσφορά' : 'Proposal'} — ${opp.title}`.slice(0, 200), language, price },
            });
            await tx.proposalVersion.create({ data: { proposal_id: created.id, version: 1, sections: sections as unknown as Prisma.InputJsonValue, price, change_note: dto.generate ? 'AI draft generated' : 'Empty outline', created_by_id: userId } });
            await tx.opportunityTracking.upsert({
                where: { organization_id_opportunity_id: { organization_id: org.id, opportunity_id: opp.id } },
                create: { organization_id: org.id, opportunity_id: opp.id, workflow_status: 'PROPOSAL' },
                update: {},
            });
            return created;
        });
        this.audit.log({ action: AuditActions.PROPOSAL_CREATED, organizationId: org.id, userId, entityType: 'proposal', entityId: proposal.id, metadata: { opportunity_id: opp.id, generated: dto.generate } });
        return this.get(org.id, proposal.id);
    }

    async get(orgId: string, id: string, version?: number) {
        const proposal = await this.prisma.proposal.findFirst({
            where: { id, organization_id: orgId },
            include: {
                created_by: { select: USER_SELECT },
                opportunity: { select: { id: true, title: true, status: true, submission_deadline: true, estimated_value: true, reference_number: true, official_url: true, authority: { select: { name: true } } } },
                versions: { select: { id: true, version: true, change_note: true, price: true, created_at: true, created_by: { select: USER_SELECT } }, orderBy: { version: 'desc' } },
                attachments: { select: { id: true, filename: true, mimetype: true, size: true, created_at: true } },
            },
        });
        if (!proposal) throw new NotFoundException('Proposal not found');
        const current = await this.prisma.proposalVersion.findUnique({ where: { proposal_id_version: { proposal_id: id, version: version ?? proposal.current_version } } });
        if (!current) throw new NotFoundException('Version not found');
        return { ...proposal, version: current, disclaimer: 'Generated draft — not legally or contractually approved content. Review before submission.' };
    }

    async saveVersion(org: OrgContext, userId: string, id: string, dto: SaveProposalVersionDto) {
        this.assertMember(org);
        const proposal = await this.prisma.proposal.findFirst({ where: { id, organization_id: org.id } });
        if (!proposal) throw new NotFoundException('Proposal not found');
        if (proposal.status === ProposalStatus.SUBMITTED || proposal.status === ProposalStatus.ARCHIVED) throw new BadRequestException('Submitted or archived proposals cannot be edited');

        const next = proposal.current_version + 1;
        await this.prisma.$transaction([
            this.prisma.proposalVersion.create({ data: { proposal_id: id, version: next, sections: dto.sections as unknown as Prisma.InputJsonValue, price: dto.price ?? null, change_note: dto.change_note, created_by_id: userId } }),
            this.prisma.proposal.update({ where: { id }, data: { current_version: next, price: dto.price ?? null } }),
        ]);
        this.audit.log({ action: AuditActions.PROPOSAL_VERSION_SAVED, organizationId: org.id, userId, entityType: 'proposal', entityId: id, metadata: { version: next } });
        return this.get(org.id, id);
    }

    async update(org: OrgContext, userId: string, id: string, dto: UpdateProposalDto) {
        this.assertMember(org);
        const proposal = await this.prisma.proposal.findFirst({ where: { id, organization_id: org.id } });
        if (!proposal) throw new NotFoundException('Proposal not found');
        if (dto.status === ProposalStatus.APPROVED && !hasOrgRole(org.role, OrgRole.ADMIN)) throw new ForbiddenException('Only admins can approve proposals');
        const updated = await this.prisma.proposal.update({ where: { id }, data: { title: dto.title?.trim(), status: dto.status } });
        if (dto.status && dto.status !== proposal.status) {
            this.audit.log({ action: AuditActions.PROPOSAL_STATUS_CHANGED, organizationId: org.id, userId, entityType: 'proposal', entityId: id, metadata: { from: proposal.status, to: dto.status } });
            if (dto.status === ProposalStatus.SUBMITTED) {
                await this.prisma.opportunityTracking.updateMany({ where: { organization_id: org.id, opportunity_id: proposal.opportunity_id }, data: { workflow_status: 'SUBMITTED' } });
            }
        }
        return updated;
    }

    async remove(org: OrgContext, userId: string, id: string) {
        const proposal = await this.prisma.proposal.findFirst({ where: { id, organization_id: org.id } });
        if (!proposal) throw new NotFoundException('Proposal not found');
        if (proposal.created_by_id !== userId && !hasOrgRole(org.role, OrgRole.ADMIN)) throw new ForbiddenException('Only the creator or an admin can delete this proposal');
        await this.prisma.proposal.delete({ where: { id } });
        return { success: true };
    }

    /** Rewrites one section in the picked language (else the proposal's own language). */
    async regenerateSection(org: OrgContext, userId: string, id: string, key: string, instructions?: string, requestedLanguage?: Language): Promise<ProposalSection> {
        this.assertMember(org);
        if (!(ProposalSectionKeys as readonly string[]).includes(key)) throw new BadRequestException('Unknown section');
        const proposal = await this.get(org.id, id);
        const opp = await this.prisma.opportunity.findUnique({ where: { id: proposal.opportunity_id }, include: { authority: { select: { name: true, authority_type: true } } } });
        const organization = await this.prisma.organization.findUnique({ where: { id: org.id } });
        const requirements = await this.analysis.latestRequirements(proposal.opportunity_id);
        const sections = proposal.version.sections as unknown as ProposalSection[];
        const prompt = [
            formatOpportunity(opp!),
            formatOrganization(organization!),
            requirements ? `## Requirements (AI-extracted)\n${JSON.stringify(requirements).slice(0, 6000)}` : '',
            `## Current proposal sections\n${sections.map((s) => `### ${s.title}\n${s.content.slice(0, 1500)}`).join('\n\n')}`,
            proposal.price ? `Proposed price: €${proposal.price}` : '',
            instructions ? `## Instructions from the user\n${instructions}` : '',
        ].join('\n\n');
        const language = requestedLanguage ?? proposal.language;
        const result = await this.ai.regenerateSection(prompt, key as ProposalSectionKey, { organizationId: org.id, userId, language });
        return { key: key as ProposalSectionKey, title: SECTION_TITLES[language][key as ProposalSectionKey], content: result.output.content, generated_by_ai: true, approved: false, model: result.model, generated_at: result.generatedAt.toISOString() };
    }

    async export(orgId: string, id: string, format: ProposalExportFormat, version?: number): Promise<{ filename: string; contentType: string; body: string | Buffer }> {
        const proposal = await this.get(orgId, id, version);
        const sections = proposal.version.sections as unknown as ProposalSection[];
        const header = [
            `# ${proposal.title}`,
            `Opportunity: ${proposal.opportunity.title}${proposal.opportunity.reference_number ? ` (${proposal.opportunity.reference_number})` : ''}`,
            `Contracting authority: ${proposal.opportunity.authority?.name ?? 'Data unavailable'}`,
            `Version ${proposal.version.version} · Status ${proposal.status}${proposal.version.price ? ` · Price €${Math.round(proposal.version.price).toLocaleString('el-GR')}` : ''}`,
        ].join('\n\n');
        const body = sections.map((s) => `## ${s.title}${s.generated_by_ai && !s.approved ? '\n\n> Generated draft — review required.' : ''}\n\n${s.content || '_Not written yet._'}`).join('\n\n');
        const markdown = `${header}\n\n${body}\n\n---\n\n_${AI_DISCLAIMER} This document is a draft prepared with the Procurement Intelligence platform and is not an official submission._\n`;
        const slug = proposal.title.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 60);

        const base = `${slug}-v${proposal.version.version}`;
        if (format === 'markdown') return { filename: `${base}.md`, contentType: 'text/markdown; charset=utf-8', body: markdown };
        if (format === 'pdf') return { filename: `${base}.pdf`, contentType: 'application/pdf', body: await buildPdf(proposal.title, markdown) };
        if (format === 'docx') return { filename: `${base}.docx`, contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', body: await buildDocx(proposal.title, markdown) };
        return { filename: `${slug}-v${proposal.version.version}.html`, contentType: 'text/html; charset=utf-8', body: this.markdownToHtml(markdown, proposal.title) };
    }

    async addAttachment(org: OrgContext, userId: string, id: string, file: { buffer: Buffer; originalname: string; mimetype: string; size: number }) {
        this.assertMember(org);
        if (!this.storageConfigured) throw new ServiceUnavailableException('File storage is not configured on this server');
        if (!file) throw new BadRequestException('File is required');
        if (file.size > MAX_ATTACHMENT_BYTES) throw new BadRequestException('File exceeds 20 MB');
        const proposal = await this.prisma.proposal.findFirst({ where: { id, organization_id: org.id }, select: { id: true } });
        if (!proposal) throw new NotFoundException('Proposal not found');
        const safeName = `${Date.now()}-${file.originalname.replace(/[^\w.\-]+/g, '_')}`;
        const uploaded = await this.gcs.uploadImageFromBuffer(file.buffer, safeName, file.mimetype, `proposals/${org.id}/${id}`);
        return this.prisma.document.create({
            data: { user_uuid: userId, organization_id: org.id, proposal_id: id, filename: file.originalname, mimetype: file.mimetype, size: file.size, url: uploaded.url, path: uploaded.path, type: file.mimetype === 'application/pdf' ? DocumentType.PDF : DocumentType.DOCUMENT },
            select: { id: true, filename: true, mimetype: true, size: true, created_at: true },
        });
    }

    async attachmentUrl(orgId: string, proposalId: string, attachmentId: string) {
        const doc = await this.prisma.document.findFirst({ where: { id: attachmentId, proposal_id: proposalId, organization_id: orgId } });
        if (!doc) throw new NotFoundException('Attachment not found');
        const filename = doc.path.split('/').pop()!;
        const folder = doc.path.split('/').slice(0, -1).join('/');
        return { url: await this.gcs.getSignedUrl(filename, folder, 15) };
    }

    async removeAttachment(org: OrgContext, proposalId: string, attachmentId: string) {
        this.assertMember(org);
        const result = await this.prisma.document.deleteMany({ where: { id: attachmentId, proposal_id: proposalId, organization_id: org.id } });
        if (!result.count) throw new NotFoundException('Attachment not found');
        return { success: true };
    }

    private async generateSections(orgId: string, userId: string, opp: any, price: number | null, language: Language): Promise<ProposalSection[]> {
        const organization = await this.prisma.organization.findUnique({ where: { id: orgId } });
        const requirements = await this.analysis.getOrGenerate(opp.id, AnalysisKind.REQUIREMENTS, { organizationId: orgId, userId }, false, language);
        const history = await this.comparables.find({ ...opp, authority_type: opp.authority?.authority_type }, { months: 36, limit: 10 });
        const prompt = [
            formatOpportunity(opp, await this.analysis.cpvLabels(opp.cpv_codes)),
            formatOrganization(organization!),
            `## Requirements and evaluation criteria (AI-extracted from official documents)\n${JSON.stringify(requirements.content).slice(0, 9000)}`,
            `## Historical context\n${history.stats.count} comparable contracts; median €${history.stats.median ?? 'n/a'}.`,
            price ? `## Pricing\nPlanned bid price: €${Math.round(price)} (excl. VAT). Use it in the pricing section.` : '## Pricing\nNo price decided yet — leave [TO CONFIRM: price] placeholders.',
            `Write all of these sections in order: ${ProposalSectionKeys.join(', ')}.`,
        ].join('\n\n');
        const result = await this.ai.generateProposal(prompt, { organizationId: orgId, userId, language });
        const byKey = new Map(result.output.sections.map((s) => [s.key, s]));
        return ProposalSectionKeys.map((key) => ({
            key,
            title: byKey.get(key)?.title || SECTION_TITLES[language][key],
            content: byKey.get(key)?.content ?? '',
            generated_by_ai: byKey.has(key),
            approved: false,
            model: result.model,
            generated_at: result.generatedAt.toISOString(),
        }));
    }

    private emptySections(language: Language): ProposalSection[] {
        return ProposalSectionKeys.map((key) => ({ key, title: SECTION_TITLES[language][key], content: '', generated_by_ai: false, approved: false }));
    }

    private assertMember(org: OrgContext) {
        if (!hasOrgRole(org.role, OrgRole.MEMBER)) throw new ForbiddenException('Viewers have read-only access');
    }

    /** Minimal, safe Markdown → HTML for export (escapes HTML first). */
    private markdownToHtml(markdown: string, title: string): string {
        const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const inline = (s: string) => escape(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/_(.+?)_/g, '<em>$1</em>');
        const lines = markdown.split('\n');
        const html: string[] = [];
        let list = false;
        for (const line of lines) {
            const isItem = /^\s*[-*]\s+/.test(line);
            if (list && !isItem) {
                html.push('</ul>');
                list = false;
            }
            if (/^# /.test(line)) html.push(`<h1>${inline(line.slice(2))}</h1>`);
            else if (/^## /.test(line)) html.push(`<h2>${inline(line.slice(3))}</h2>`);
            else if (/^### /.test(line)) html.push(`<h3>${inline(line.slice(4))}</h3>`);
            else if (/^> /.test(line)) html.push(`<p class="draft">${inline(line.slice(2))}</p>`);
            else if (/^---$/.test(line)) html.push('<hr/>');
            else if (isItem) {
                if (!list) {
                    html.push('<ul>');
                    list = true;
                }
                html.push(`<li>${inline(line.replace(/^\s*[-*]\s+/, ''))}</li>`);
            } else if (line.trim()) html.push(`<p>${inline(line)}</p>`);
        }
        if (list) html.push('</ul>');
        return `<!doctype html><html lang="el"><head><meta charset="utf-8"/><title>${escape(title)}</title><style>body{font-family:Inter,Arial,sans-serif;color:#0f172a;max-width:820px;margin:40px auto;padding:0 24px;line-height:1.55}h1{font-size:24px}h2{font-size:18px;margin-top:28px;border-bottom:1px solid #e2e8f0;padding-bottom:4px}.draft{background:#e6f5f3;border-left:3px solid #0e8a7e;padding:6px 10px;font-size:13px}</style></head><body>${html.join('\n')}</body></html>`;
    }
}
