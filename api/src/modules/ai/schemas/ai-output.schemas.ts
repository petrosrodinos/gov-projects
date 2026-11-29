import { z } from 'zod';

/** Output contracts for every AI task. All model output is validated against these. */

const sourcedItem = z.object({
    text: z.string().describe('The requirement/fact, quoted or closely paraphrased from the source text'),
    source: z.string().nullable().describe('Where it was found, e.g. "Document 2, p.14" or "Notice metadata"; null if not stated'),
});

export const OpportunitySummarySchema = z.object({
    summary: z.string(),
    key_points: z.array(z.string()).max(8),
    important_requirements: z.array(z.string()).max(10),
    risks: z.array(z.string()).max(8),
    recommended_next_actions: z.array(z.string()).max(6),
    data_gaps: z.array(z.string()).max(6).describe('Information that is missing from the available data'),
});
export type OpportunitySummary = z.infer<typeof OpportunitySummarySchema>;

export const RequirementsSchema = z.object({
    technical: z.array(sourcedItem),
    eligibility: z.array(sourcedItem),
    experience: z.array(sourcedItem),
    certifications: z.array(sourcedItem),
    financial: z.array(sourcedItem),
    personnel: z.array(sourcedItem),
    deadlines: z.array(sourcedItem),
    evaluation_criteria: z.array(sourcedItem),
    submission_documents: z.array(sourcedItem),
    espd_required: z.enum(['yes', 'no', 'unknown']),
    coverage_note: z.string().describe('What sources were available and what could not be analyzed'),
});
export type Requirements = z.infer<typeof RequirementsSchema>;

export const MatchExplanationSchema = z.object({
    score: z.number().int().min(0).max(100),
    why: z.array(z.string()).max(6),
    relevant_requirements: z.array(z.string()).max(6),
    relevant_cpvs: z.array(z.string()).max(6),
    budget_fit: z.string(),
    geographic_fit: z.string(),
    deadline_fit: z.string(),
    capability_fit: z.string(),
    potential_problems: z.array(z.string()).max(6),
    missing_requirements: z.array(z.string()).max(6),
    risk_level: z.enum(['LOW', 'MEDIUM', 'HIGH']),
});
export type MatchExplanation = z.infer<typeof MatchExplanationSchema>;

export const BidAnalysisSchema = z.object({
    decision: z.enum(['BID', 'NO_BID', 'REVIEW']),
    score: z.number().int().min(0).max(100),
    factors: z
        .array(
            z.object({
                key: z.enum(['strategic_fit', 'technical_fit', 'financial_fit', 'qualification', 'experience', 'certifications', 'deadline', 'effort', 'competition', 'margin', 'historical_pricing']),
                score: z.number().int().min(0).max(100),
                assessment: z.string(),
            }),
        )
        .min(5),
    strengths: z.array(z.string()).max(8),
    risks: z.array(z.string()).max(8),
    recommendation: z.string(),
});
export type BidAnalysisOutput = z.infer<typeof BidAnalysisSchema>;

export const PriceReasoningSchema = z.object({
    reasoning: z.string().describe('Plain-language explanation of the recommendation grounded in the statistics provided'),
    adjustment_factor: z.number().min(0.9).max(1.1).describe('Multiplier applied to the statistical recommendation (1 = no change)'),
    caveats: z.array(z.string()).max(5),
});
export type PriceReasoning = z.infer<typeof PriceReasoningSchema>;

export const ProposalSectionKeys = [
    'executive_summary',
    'understanding_of_requirements',
    'proposed_solution',
    'methodology',
    'implementation_plan',
    'timeline',
    'deliverables',
    'team',
    'support',
    'assumptions',
    'pricing',
] as const;
export type ProposalSectionKey = (typeof ProposalSectionKeys)[number];

export const ProposalDraftSchema = z.object({
    sections: z.array(z.object({ key: z.enum(ProposalSectionKeys), title: z.string(), content: z.string().describe('Markdown content') })),
});
export type ProposalDraft = z.infer<typeof ProposalDraftSchema>;

export const ProposalSectionSchema = z.object({ content: z.string() });

export const SearchInterpretationSchema = z.object({
    scope: z.enum(['opportunities', 'consultations', 'historical']),
    intent: z.enum(['list', 'statistics', 'top_suppliers', 'top_authorities']),
    keywords: z.array(z.string()).max(8).describe('Greek and/or English keywords for title/description search'),
    cpv_prefixes: z.array(z.string()).max(6).describe('CPV code prefixes (2–8 digits) only when confident, e.g. "72" for IT services'),
    regions: z.array(z.string()).max(6).describe('NUTS-2 region codes from the provided list'),
    min_budget: z.number().nullable(),
    max_budget: z.number().nullable(),
    statuses: z.array(z.enum(['UPCOMING', 'ACTIVE', 'CLOSED', 'AWARDED', 'CONTRACTED', 'PAID', 'CANCELLED', 'HISTORICAL'])).max(6),
    within_last_days: z.number().int().nullable().describe('Restrict to records published/awarded in the last N days'),
    deadline_within_days: z.number().int().nullable(),
    authority_name: z.string().nullable(),
    supplier_name: z.string().nullable(),
    use_organization_profile: z.boolean().describe('True when the user asks for things matching "my company"'),
    explanation: z.string().describe('One sentence describing how the question was interpreted'),
});
export type SearchInterpretation = z.infer<typeof SearchInterpretationSchema>;

export const GroundedAnswerSchema = z.object({
    answer: z.string().describe('Markdown answer. Cite records inline as [1], [2] matching the numbered context items.'),
    cited: z.array(z.number().int()).describe('Numbers of the context items actually used'),
    insufficient_data: z.boolean(),
});
export type GroundedAnswer = z.infer<typeof GroundedAnswerSchema>;

export const DocumentAnalysisSchema = z.object({
    document_type: z.enum(['NOTICE', 'SPECIFICATIONS', 'INVITATION', 'AWARD_DECISION', 'CONTRACT', 'CLARIFICATION', 'OTHER']),
    summary: z.string(),
    requirements: z.array(sourcedItem),
    deadlines: z.array(sourcedItem),
    eligibility: z.array(sourcedItem),
    technical_specifications: z.array(sourcedItem),
    financial_conditions: z.array(sourcedItem),
    evaluation_criteria: z.array(sourcedItem),
    risks: z.array(z.string()),
    clarification_questions: z.array(z.string()),
});
export type DocumentAnalysisOutput = z.infer<typeof DocumentAnalysisSchema>;

export const DocumentAnswerSchema = z.object({
    answer: z.string(),
    references: z.array(z.object({ page: z.number().int().nullable(), quote: z.string() })).max(8),
    found_in_document: z.boolean(),
});
export type DocumentAnswer = z.infer<typeof DocumentAnswerSchema>;

export const OrganizationOfferSchema = z.object({
    industries: z.array(z.string()).max(8),
    services: z.array(z.string()).max(8),
    products: z.array(z.string()).max(8),
    keywords: z.array(z.string()).max(10),
    capabilities: z.array(z.string()).max(8),
    cpv_codes: z.array(z.string()).max(8).describe('Most relevant 8-digit CPV codes, e.g. "72000000-5"; only codes you are confident exist'),
});
export type OrganizationOffer = z.infer<typeof OrganizationOfferSchema>;

export const ProjectSuggestionSchema = z.object({
    name: z.string().describe('Short project name, max 60 characters'),
    description: z.string().describe('2-3 sentences describing what procurement this project tracks, including what is out of scope'),
    goals: z.string().describe('Short bullet list (use "- ") of concrete goals; keep any numbers or regions the user gave'),
    stages: z.array(z.enum(['CONSULTATION', 'REQUEST', 'TENDER', 'AWARD', 'CONTRACT', 'PAYMENT'])).max(6),
    keywords: z.array(z.string()).max(12).describe('Words that relevant tenders contain; include Greek equivalents'),
    excluded_keywords: z.array(z.string()).max(8).describe('Words that signal an irrelevant tender'),
    cpv_codes: z.array(z.string()).max(8).describe('Relevant 8-digit CPV codes, e.g. "72000000-5"'),
    regions: z.array(z.string()).max(13).describe('NUTS-2 region codes from the provided list; empty when the user did not restrict geography'),
    procedure_types: z.array(z.enum(['OPEN', 'RESTRICTED', 'NEGOTIATED', 'DIRECT_AWARD', 'COMPETITIVE_DIALOGUE', 'INNOVATION_PARTNERSHIP'])).max(6).describe('Only when the user restricts procedure types; otherwise empty'),
    min_budget: z.number().nullable().describe('EUR; only when the user or company profile implies one'),
    max_budget: z.number().nullable(),
    semantic_criteria: z.string().describe('Plain-language description of the ideal opportunity and what to exclude, max 600 characters'),
    min_score: z.number().int().describe('Suggested minimum match score for alerts, 40-80'),
    deadline_within_days: z.number().int().describe('Suggested deadline reminder in days, 7-30'),
});
export type ProjectSuggestion = z.infer<typeof ProjectSuggestionSchema>;

export const ConsultationCommentSummarySchema = z.object({
    summary: z.string().describe('Neutral overview in 3-5 sentences: who commented (by type, e.g. suppliers, associations), the main positions and the level of agreement'),
    key_points: z.array(z.string()).max(8).describe('Distinct concrete points raised by commenters (requested changes, objections, questions, support), one short sentence each, most frequent or most substantive first'),
});
export type ConsultationCommentSummary = z.infer<typeof ConsultationCommentSummarySchema>;
