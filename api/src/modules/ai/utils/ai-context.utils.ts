import { getRegion } from '@/shared/config/geography/nuts-regions';
import { truncate } from '@/shared/utils/text/text.utils';

/** Formats data as compact, labeled text blocks for prompts. Missing values are explicit. */

const NA = 'Data unavailable';
const money = (v: number | null | undefined) => (v === null || v === undefined ? NA : `€${Math.round(v).toLocaleString('el-GR')}`);
const date = (v: Date | string | null | undefined) => (v ? new Date(v).toISOString().slice(0, 16).replace('T', ' ') : NA);
const list = (v: string[] | null | undefined) => (v?.length ? v.join(', ') : NA);

export interface OpportunityLike {
    id: string;
    title: string;
    description?: string | null;
    status: string;
    stage: string;
    procedure_type: string;
    procedure_type_raw?: string | null;
    contract_type: string;
    contract_type_raw?: string | null;
    notice_type?: string | null;
    legal_context?: string | null;
    award_criteria?: string | null;
    reference_number?: string | null;
    procedure_number?: string | null;
    platform?: string | null;
    estimated_value?: number | null;
    estimated_value_with_vat?: number | null;
    award_value?: number | null;
    published_at?: Date | null;
    submission_deadline?: Date | null;
    region_code?: string | null;
    city?: string | null;
    cpv_codes: string[];
    duration_value?: number | null;
    duration_unit?: string | null;
    requires_espd?: boolean | null;
    official_url?: string | null;
    authority?: { name: string; authority_type?: string | null } | null;
}

export const formatOpportunity = (o: OpportunityLike, cpvLabels: Record<string, string> = {}): string =>
    [
        `## Opportunity`,
        `Title: ${o.title}`,
        `Lifecycle status: ${o.status} (stage ${o.stage})`,
        `Contracting authority: ${o.authority?.name ?? NA}${o.authority?.authority_type ? ` (${o.authority.authority_type})` : ''}`,
        `Procedure: ${o.procedure_type_raw ?? o.procedure_type} · Contract type: ${o.contract_type_raw ?? o.contract_type}${o.notice_type ? ` · Notice: ${o.notice_type}` : ''}`,
        `Legal context: ${o.legal_context ?? NA}`,
        `Award criteria: ${o.award_criteria ?? NA}`,
        `Estimated value (excl. VAT): ${money(o.estimated_value)} · incl. VAT: ${money(o.estimated_value_with_vat)}`,
        o.award_value ? `Award value: ${money(o.award_value)}` : null,
        `Published: ${date(o.published_at)} · Submission deadline: ${date(o.submission_deadline)}`,
        `Location: ${getRegion(o.region_code)?.name_en ?? NA}${o.city ? `, ${o.city}` : ''}`,
        `CPV: ${o.cpv_codes.length ? o.cpv_codes.map((c) => (cpvLabels[c] ? `${c} (${cpvLabels[c]})` : c)).join('; ') : NA}`,
        `Duration: ${o.duration_value ? `${o.duration_value} ${o.duration_unit ?? ''}` : NA}`,
        `ESPD indicator: ${o.requires_espd === null || o.requires_espd === undefined ? 'unknown' : o.requires_espd ? 'likely required' : 'likely not required'}`,
        `Reference: ${o.reference_number ?? NA}${o.procedure_number ? ` · e-procurement no. ${o.procedure_number}` : ''}`,
        o.description ? `Items / description:\n${truncate(o.description, 3000)}` : 'Description: Data unavailable',
    ]
        .filter(Boolean)
        .join('\n');

export interface OrganizationLike {
    name: string;
    description?: string | null;
    industries: string[];
    services: string[];
    products: string[];
    geographic_coverage: string[];
    cpv_codes: string[];
    keywords: string[];
    capabilities: string[];
    certifications: string[];
    previous_projects: unknown;
    employees_count?: number | null;
    team_description?: string | null;
    annual_turnover?: number | null;
    relevant_experience?: string | null;
}

export const formatOrganization = (org: OrganizationLike): string => {
    const projects = Array.isArray(org.previous_projects) ? (org.previous_projects as any[]) : [];
    return [
        `## Bidding company profile`,
        `Name: ${org.name}`,
        `Description: ${org.description ?? NA}`,
        `Industries: ${list(org.industries)}`,
        `Services: ${list(org.services)}`,
        `Products: ${list(org.products)}`,
        `Geographic coverage: ${list(org.geographic_coverage)}`,
        `CPVs of interest: ${list(org.cpv_codes)}`,
        `Capabilities: ${list(org.capabilities)}`,
        `Certifications: ${list(org.certifications)}`,
        `Employees: ${org.employees_count ?? NA}`,
        `Team: ${org.team_description ?? NA}`,
        `Annual turnover: ${org.annual_turnover ? money(org.annual_turnover) : 'not provided'}`,
        `Relevant experience: ${org.relevant_experience ?? NA}`,
        `Previous projects: ${projects.length ? projects.slice(0, 10).map((p) => `${p.title ?? p.name ?? 'Project'}${p.client ? ` for ${p.client}` : ''}${p.value ? ` (€${p.value})` : ''}${p.year ? ` ${p.year}` : ''}`).join('; ') : NA}`,
    ].join('\n');
};

export const formatProject = (p: { name: string; description?: string | null; goals?: string | null }, criteria: { keywords: string[]; cpvs: string[]; regions: string[]; budgetMin?: number; budgetMax?: number; semantic?: string[] }): string =>
    [
        `## Monitoring project`,
        `Name: ${p.name}`,
        `Description: ${p.description ?? NA}`,
        `Goals: ${p.goals ?? NA}`,
        `Keywords: ${list(criteria.keywords)}`,
        `CPV filters: ${list(criteria.cpvs)}`,
        `Regions: ${list(criteria.regions.map((r) => getRegion(r)?.name_en ?? r))}`,
        `Budget range: ${criteria.budgetMin ? money(criteria.budgetMin) : 'any'} – ${criteria.budgetMax ? money(criteria.budgetMax) : 'any'}`,
        criteria.semantic?.length ? `Semantic criteria: ${criteria.semantic.join(' | ')}` : null,
    ]
        .filter(Boolean)
        .join('\n');

export const AI_DISCLAIMER = 'AI-generated analysis — not legal advice. Verify against official tender documents.';
