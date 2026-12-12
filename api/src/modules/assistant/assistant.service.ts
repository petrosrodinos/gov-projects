import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Language, Prisma, ProcurementStatus } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { getRegion } from '@/shared/config/geography/nuts-regions';
import { truncate } from '@/shared/utils/text/text.utils';
import { ProcurementAiService } from '@/modules/ai/procurement-ai.service';
import { AI_DISCLAIMER, formatOpportunity, formatOrganization } from '@/modules/ai/utils/ai-context.utils';
import { SearchService } from '@/modules/search/search.service';
import { DocumentsService } from '@/modules/documents/documents.service';
import { ComparablesService } from '@/modules/intelligence/comparables.service';

export interface AssistantContext {
    project_id?: string;
    opportunity_id?: string;
}

interface ContextItem {
    n: number;
    type: 'opportunity' | 'consultation' | 'contract' | 'award' | 'supplier' | 'authority' | 'document' | 'statistics' | 'project' | 'organization';
    id: string | null;
    title: string;
    text: string;
}

const MAX_HISTORY = 6;
const MATCH_INTENT = /match|promising|relevant|for us|my company|our company|recommend|ταιρι|για εμάς|εταιρεία μου|σχετικ/i;
const money = (v: number | null | undefined) => (v ? `€${Math.round(v).toLocaleString('el-GR')}` : 'Data unavailable');
const date = (v: Date | string | null | undefined) => (v ? new Date(v).toISOString().slice(0, 10) : 'Data unavailable');

/**
 * Persistent AI assistant (spec §39–40). Pipeline: intent detection → structured database
 * search → relevant records → document retrieval → OpenAI → answer + citations. The model
 * only sees internal records and must cite them; it never queries the database itself.
 */
@Injectable()
export class AssistantService {
    private readonly logger = new Logger(AssistantService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly ai: ProcurementAiService,
        private readonly search: SearchService,
        private readonly documents: DocumentsService,
        private readonly comparables: ComparablesService,
    ) {}

    list(orgId: string, userId: string) {
        return this.prisma.aiConversation.findMany({
            where: { organization_id: orgId, user_id: userId },
            orderBy: { updated_at: 'desc' },
            take: 50,
            select: { id: true, title: true, context: true, created_at: true, updated_at: true },
        });
    }

    async create(orgId: string, userId: string, context: AssistantContext = {}) {
        return this.prisma.aiConversation.create({ data: { organization_id: orgId, user_id: userId, title: 'New conversation', context: context as Prisma.InputJsonValue } });
    }

    async get(orgId: string, userId: string, id: string) {
        const conversation = await this.prisma.aiConversation.findFirst({ where: { id, organization_id: orgId, user_id: userId }, include: { messages: { orderBy: { created_at: 'asc' } } } });
        if (!conversation) throw new NotFoundException('Conversation not found');
        return conversation;
    }

    async remove(orgId: string, userId: string, id: string) {
        const result = await this.prisma.aiConversation.deleteMany({ where: { id, organization_id: orgId, user_id: userId } });
        if (!result.count) throw new NotFoundException('Conversation not found');
        return { success: true };
    }

    async send(orgId: string, userId: string, conversationId: string, content: string, context: AssistantContext = {}, requestedLanguage?: Language) {
        const language = await this.ai.resolveLanguage(userId, requestedLanguage);
        const conversation = await this.get(orgId, userId, conversationId);
        const merged: AssistantContext = { ...(conversation.context as AssistantContext), ...context };
        await this.prisma.aiMessage.create({ data: { conversation_id: conversationId, role: 'user', content } });

        const items: ContextItem[] = [];
        const add = (item: Omit<ContextItem, 'n'>) => items.push({ ...item, n: items.length + 1 });
        let intent: unknown = null;

        const org = await this.prisma.organization.findUnique({ where: { id: orgId } });
        if (org) add({ type: 'organization', id: org.id, title: org.name, text: formatOrganization(org) });

        if (merged.project_id) {
            const project = await this.prisma.project.findFirst({ where: { id: merged.project_id, organization_id: orgId }, include: { filters: { where: { is_active: true } } } });
            if (project) add({ type: 'project', id: project.id, title: project.name, text: `Project "${project.name}": ${project.description ?? ''}\nFilters: ${JSON.stringify(project.filters.map((f) => f.definition)).slice(0, 1500)}` });
        }

        if (merged.opportunity_id) await this.addOpportunityContext(orgId, merged.opportunity_id, content, add);
        if (!merged.opportunity_id && MATCH_INTENT.test(content)) await this.addTopMatches(orgId, merged.project_id, add);

        // Structured search for questions about the wider market (not only the selected opportunity).
        const needsSearch = !merged.opportunity_id || /(find|show|list|which|similar|top|average|median|how many|βρες|ποι|μέσ|παρόμοι|historical|ιστορικ|competitor|supplier|municipal)/i.test(content);
        if (needsSearch) {
            try {
                const structured = await this.search.interpret(orgId, userId, content, { useProfile: /my company|match.*me|for us|για εμάς|εταιρεία μου/i.test(content), language });
                intent = structured;
                const result: any = await this.search.execute(orgId, userId, structured, 1, 10);
                this.addSearchResults(result, add);
            } catch (error) {
                this.logger.warn(`Assistant search step failed: ${error.message}`);
            }
        }

        const history = conversation.messages.slice(-MAX_HISTORY).map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${truncate(m.content, 800)}`).join('\n');
        const prompt = [
            history ? `## Conversation so far\n${history}` : '',
            `## Numbered context records (internal platform data)\n${items.map((i) => `[${i.n}] (${i.type}) ${i.text}`).join('\n\n')}`,
            `## User question\n${content}`,
        ].join('\n\n');

        let answer: string;
        let citations: { n: number; type: string; id: string | null; title: string }[] = [];
        let model: string | null = null;
        try {
            const result = await this.ai.answerProcurementQuestion(prompt, { organizationId: orgId, userId, language });
            answer = result.output.answer;
            model = result.model;
            const cited = new Set(result.output.cited);
            citations = items.filter((i) => cited.has(i.n) && i.type !== 'organization').map((i) => ({ n: i.n, type: i.type, id: i.id, title: i.title }));
        } catch (error) {
            answer =
                language === Language.el
                    ? `Δεν ήταν δυνατή η δημιουργία απάντησης αυτή τη στιγμή (${error.message}). Οι εγγραφές που βρέθηκαν παρατίθενται παρακάτω.`
                    : `I couldn't generate an answer right now (${error.message}). The records I found are listed below.`;
            citations = items.filter((i) => i.type !== 'organization').slice(0, 8).map((i) => ({ n: i.n, type: i.type, id: i.id, title: i.title }));
        }

        const suggested_actions = this.suggestActions(content, merged);
        const message = await this.prisma.aiMessage.create({
            data: { conversation_id: conversationId, role: 'assistant', content: answer, citations: { items: citations, suggested_actions, disclaimer: AI_DISCLAIMER } as Prisma.InputJsonValue, intent: intent as Prisma.InputJsonValue, model },
        });
        await this.prisma.aiConversation.update({
            where: { id: conversationId },
            data: { context: merged as Prisma.InputJsonValue, ...(conversation.title === 'New conversation' && { title: truncate(content, 80) }) },
        });
        return message;
    }

    private async addOpportunityContext(orgId: string, opportunityId: string, question: string, add: (i: Omit<ContextItem, 'n'>) => void) {
        const opp = await this.prisma.opportunity.findUnique({
            where: { id: opportunityId },
            include: {
                authority: { select: { name: true, authority_type: true } },
                matches: { where: { organization_id: orgId }, orderBy: { score: 'desc' }, take: 1 },
                analyses: { orderBy: { generated_at: 'desc' }, take: 2 },
                bid_analyses: { where: { organization_id: orgId }, orderBy: { generated_at: 'desc' }, take: 1 },
                price_analyses: { where: { organization_id: orgId }, orderBy: { generated_at: 'desc' }, take: 1 },
            },
        });
        if (!opp) return;
        add({ type: 'opportunity', id: opp.id, title: opp.title, text: formatOpportunity(opp) });
        const match = opp.matches[0];
        if (match) add({ type: 'opportunity', id: opp.id, title: `Match analysis — ${opp.title}`, text: `Match score ${match.score}/100. Breakdown: ${JSON.stringify((match.breakdown as any)?.factors ?? [])}. ${match.explanation ? `AI explanation: ${JSON.stringify(match.explanation)}` : ''}` });
        opp.analyses.forEach((a) => add({ type: 'opportunity', id: opp.id, title: `${a.kind.toLowerCase()} (AI analysis)`, text: `${a.kind} analysis (AI, ${date(a.generated_at)}): ${truncate(JSON.stringify(a.content), 3500)}` }));
        if (opp.bid_analyses[0]) add({ type: 'opportunity', id: opp.id, title: 'Latest bid/no-bid analysis', text: `Bid analysis: ${opp.bid_analyses[0].decision} ${opp.bid_analyses[0].score}/100. ${opp.bid_analyses[0].recommendation}` });
        if (opp.price_analyses[0]) {
            const p = opp.price_analyses[0];
            add({ type: 'statistics', id: opp.id, title: 'Latest price analysis', text: `Price analysis: recommended ${money(p.recommended_price)} (range ${money(p.range_low)}–${money(p.range_high)}, confidence ${p.confidence ?? 'n/a'}%). Median of ${p.comparable_count} comparables ${money(p.median)}.` });
        }

        const history = await this.comparables.find({ ...opp, authority_type: opp.authority?.authority_type }, { months: 36, limit: 8 });
        if (history.records.length) {
            add({ type: 'statistics', id: null, title: 'Comparable historical contracts', text: `${history.stats.count} comparable contracts (last 36 months): median ${money(history.stats.median)}, P25 ${money(history.stats.p25)}, P75 ${money(history.stats.p75)}, award/budget ratio ${history.stats.award_to_budget_ratio ?? 'n/a'}.` });
            history.records.slice(0, 6).forEach((r) => add({ type: r.type, id: r.id, title: r.title, text: `${r.type} "${r.title}" — ${money(r.value)} · ${r.authority_name ?? 'n/a'} · ${date(r.date)} · winners: ${r.suppliers.map((s) => s.name).join(', ') || 'n/a'}` }));
        }

        const chunks = await this.documents.retrieve({ opportunityId }, question, 6000);
        const docIndex = new Map<string, number>();
        chunks.forEach((c) => {
            if (!docIndex.has(c.document_id)) docIndex.set(c.document_id, docIndex.size + 1);
            add({ type: 'document', id: c.document_id, title: c.document_name, text: `Document "${c.document_name}" pages ${c.page_from ?? '?'}–${c.page_to ?? '?'}: ${c.content}` });
        });
    }

    /** The organization's best-scoring biddable matches — the grounded answer to "what fits us?". */
    private async addTopMatches(orgId: string, projectId: string | undefined, add: (i: Omit<ContextItem, 'n'>) => void) {
        const matches = await this.prisma.opportunityMatch.findMany({
            where: {
                organization_id: orgId,
                ...(projectId && { project_id: projectId }),
                opportunity: { status: { in: [ProcurementStatus.ACTIVE, ProcurementStatus.UPCOMING] }, OR: [{ submission_deadline: null }, { submission_deadline: { gte: new Date() } }] },
            },
            orderBy: { score: 'desc' },
            take: 25,
            include: { project: { select: { name: true } }, opportunity: { include: { authority: { select: { name: true } } } } },
        });
        const seen = new Set<string>();
        for (const m of matches) {
            if (seen.has(m.opportunity_id) || seen.size >= 10) continue;
            seen.add(m.opportunity_id);
            const o = m.opportunity;
            add({
                type: 'opportunity',
                id: o.id,
                title: o.title,
                text: `Matched opportunity "${o.title}" — match ${m.score}/100 (project "${m.project.name}"), status ${o.status}, value ${money(o.estimated_value)}, deadline ${date(o.submission_deadline)}, authority ${o.authority?.name ?? 'n/a'}, region ${getRegion(o.region_code)?.name_en ?? 'n/a'}, CPV ${o.cpv_codes.join(', ') || 'n/a'}`,
            });
        }
    }

    private addSearchResults(result: any, add: (i: Omit<ContextItem, 'n'>) => void) {
        if (!result) return;
        if (result.kind === 'opportunities') {
            (result.data ?? []).forEach((o: any) =>
                add({ type: 'opportunity', id: o.id, title: o.title, text: `Opportunity "${o.title}" — status ${o.status}, value ${money(o.estimated_value)}, deadline ${date(o.submission_deadline)}, authority ${o.authority?.name ?? 'n/a'}, region ${getRegion(o.region_code)?.name_en ?? 'n/a'}, CPV ${o.cpv_codes?.join(', ') || 'n/a'}${o.match ? `, match ${o.match.score}/100` : ''}` }),
            );
        } else if (result.kind === 'consultations') {
            (result.data ?? []).forEach((c: any) => add({ type: 'consultation', id: c.id, title: c.title, text: `Consultation "${c.title}" — ${c.status}, comments until ${date(c.comment_deadline)}, ${c.authority_name ?? 'n/a'}` }));
        } else if (result.kind === 'contracts') {
            (result.data ?? []).forEach((c: any) => add({ type: 'contract', id: c.id, title: c.title, text: `Contract "${c.title}" — ${money(c.contract_value)} signed ${date(c.signed_date)} by ${c.authority?.name ?? 'n/a'}; suppliers: ${c.suppliers?.map((s: any) => s.name).join(', ') || 'n/a'}` }));
        } else if (result.kind === 'statistics') {
            const s = result.data;
            add({ type: 'statistics', id: null, title: 'Historical statistics', text: `Statistics over ${s.count} ${s.dataset}: total ${money(s.total_value)}, average ${money(s.average)}, median ${money(s.median)}, min ${money(s.minimum)}, max ${money(s.maximum)}; below budget ${s.budget_vs_final?.below_budget ?? 'n/a'}, above budget ${s.budget_vs_final?.above_budget ?? 'n/a'}; award rate ${s.award_rate?.rate ?? 'n/a'}; top suppliers: ${(s.top_suppliers ?? []).slice(0, 5).map((x: any) => `${x.name} (${x.wins})`).join(', ')}` });
        } else if (result.kind === 'competitors') {
            (result.data?.suppliers ?? []).slice(0, 10).forEach((s: any) => add({ type: 'supplier', id: s.supplier.id, title: s.supplier.name, text: `Supplier ${s.supplier.name}: ${s.awards} awards, total ${money(s.total_value)}, average ${money(s.average_value)}, authorities: ${s.relevant_authorities.map((a: any) => a.name).join(', ')}` }));
        } else if (result.kind === 'authorities') {
            (result.data ?? []).slice(0, 10).forEach((a: any) => add({ type: 'authority', id: a.authority.id, title: a.authority.name, text: `Authority ${a.authority.name}: ${a.procurements} procurements, total spending ${money(a.total_spending)}, most common category ${a.most_common_category ?? 'n/a'}` }));
        }
    }

    private suggestActions(content: string, context: AssistantContext) {
        if (!context.opportunity_id) return [];
        const actions: { type: string; label: string; opportunity_id: string }[] = [];
        if (/proposal|πρόταση|προσφορ/i.test(content)) actions.push({ type: 'generate_proposal', label: 'Generate proposal', opportunity_id: context.opportunity_id });
        if (/bid|no.?bid|συμμετοχ/i.test(content)) actions.push({ type: 'bid_analysis', label: 'Run bid analysis', opportunity_id: context.opportunity_id });
        if (/price|pricing|τιμ/i.test(content)) actions.push({ type: 'price_analysis', label: 'Recommend price', opportunity_id: context.opportunity_id });
        return actions;
    }
}
