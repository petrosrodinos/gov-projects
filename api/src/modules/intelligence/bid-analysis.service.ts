import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AnalysisKind, Language, OrgRole, Prisma } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { OrgContext, hasOrgRole } from '@/shared/interfaces/org-context.interface';
import { mean } from '@/shared/utils/text/stats.utils';
import { ProcurementAiService } from '@/modules/ai/procurement-ai.service';
import { PromptVersions } from '@/modules/ai/prompts/prompts';
import { formatOpportunity, formatOrganization } from '@/modules/ai/utils/ai-context.utils';
import { AuditActions, AuditService } from '@/modules/audit/audit.service';
import { AnalysisService } from './analysis.service';
import { ComparablesService } from './comparables.service';

const FACTOR_LABELS: Record<string, string> = {
    strategic_fit: 'Strategic fit',
    technical_fit: 'Technical fit',
    financial_fit: 'Financial fit',
    qualification: 'Qualification requirements',
    experience: 'Previous experience',
    certifications: 'Certifications',
    deadline: 'Deadline',
    effort: 'Estimated effort',
    competition: 'Competition level',
    margin: 'Expected margin',
    historical_pricing: 'Historical pricing',
};

/** Bid / No-bid / Review analysis (spec §27) grounded in requirements, profile and history. */
@Injectable()
export class BidAnalysisService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly ai: ProcurementAiService,
        private readonly analysis: AnalysisService,
        private readonly comparables: ComparablesService,
        private readonly audit: AuditService,
    ) {}

    async create(org: OrgContext, userId: string, opportunityId: string, projectId?: string, requestedLanguage?: Language) {
        const language = await this.ai.resolveLanguage(userId, requestedLanguage);
        if (!hasOrgRole(org.role, OrgRole.MEMBER)) throw new ForbiddenException('Viewers cannot run bid analysis');
        const [opp, organization] = await Promise.all([
            this.prisma.opportunity.findUnique({ where: { id: opportunityId }, include: { authority: { select: { name: true, authority_type: true } } } }),
            this.prisma.organization.findUnique({ where: { id: org.id } }),
        ]);
        if (!opp) throw new NotFoundException('Opportunity not found');
        if (projectId) {
            const project = await this.prisma.project.findFirst({ where: { id: projectId, organization_id: org.id }, select: { id: true } });
            if (!project) throw new NotFoundException('Project not found');
        }

        const requirements = await this.analysis.getOrGenerate(opportunityId, AnalysisKind.REQUIREMENTS, { organizationId: org.id, userId }, false, language);
        const history = await this.comparables.find({ ...opp, authority_type: opp.authority?.authority_type }, { months: 36, limit: 25 });
        const match = await this.prisma.opportunityMatch.findFirst({ where: { organization_id: org.id, opportunity_id: opportunityId, ...(projectId && { project_id: projectId }) }, orderBy: { score: 'desc' } });
        const bids = (
            await this.prisma.contract.findMany({
                where: { id: { in: history.records.filter((r) => r.type === 'contract').map((r) => r.id) }, bids_submitted: { not: null } },
                select: { bids_submitted: true },
            })
        ).map((c) => c.bids_submitted!);
        const distinctWinners = new Set(history.records.flatMap((r) => r.suppliers.map((s) => s.id))).size;
        const daysLeft = opp.submission_deadline ? Math.floor((opp.submission_deadline.getTime() - Date.now()) / 86_400_000) : null;

        const prompt = [
            formatOpportunity(opp, await this.analysis.cpvLabels(opp.cpv_codes)),
            `Days until deadline: ${daysLeft ?? 'Data unavailable'}`,
            formatOrganization(organization!),
            `## Extracted requirements (AI, from official documents)\n${JSON.stringify(requirements.content).slice(0, 9000)}`,
            `## Historical market data (${history.stats.count} comparable contracts, last 36 months)`,
            JSON.stringify(history.stats),
            `Distinct winning suppliers among comparables: ${distinctWinners}. Average bids submitted: ${mean(bids)?.toFixed(1) ?? 'Data unavailable'}.`,
            match ? `## Platform match score: ${match.score}/100\n${JSON.stringify((match.breakdown as any)?.factors ?? [])}` : '',
        ].join('\n\n');

        const result = await this.ai.analyzeBid(prompt, { organizationId: org.id, userId, language });
        const factors = result.output.factors.map((f) => ({ ...f, label: FACTOR_LABELS[f.key] ?? f.key }));
        const saved = await this.prisma.bidAnalysis.create({
            data: {
                organization_id: org.id,
                opportunity_id: opportunityId,
                project_id: projectId ?? match?.project_id ?? null,
                created_by_id: userId,
                decision: result.output.decision,
                score: result.output.score,
                factors: { items: factors, context: { comparables: history.stats.count, distinct_winners: distinctWinners, avg_bids: mean(bids), days_left: daysLeft, match_score: match?.score ?? null } } as unknown as Prisma.InputJsonValue,
                strengths: result.output.strengths,
                risks: result.output.risks,
                recommendation: result.output.recommendation,
                language,
                model: result.model,
                prompt_version: PromptVersions.BID,
                source_data_version: opp.content_hash,
            },
            include: { created_by: { select: { id: true, full_name: true, email: true } } },
        });
        this.audit.log({ action: AuditActions.BID_ANALYSIS_CREATED, organizationId: org.id, userId, entityType: 'opportunity', entityId: opportunityId, metadata: { analysis_id: saved.id, decision: saved.decision, score: saved.score } });
        return saved;
    }

    list(orgId: string, opportunityId: string) {
        return this.prisma.bidAnalysis.findMany({ where: { organization_id: orgId, opportunity_id: opportunityId }, orderBy: { generated_at: 'desc' }, take: 20, include: { created_by: { select: { id: true, full_name: true, email: true } } } });
    }
}
