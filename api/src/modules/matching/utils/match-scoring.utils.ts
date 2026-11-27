import { ProcurementStatus } from 'generated/prisma';
import { normalizeText, tokenize } from '@/shared/utils/text/text.utils';
import { clamp } from '@/shared/utils/text/stats.utils';

export interface MatchCriteria {
    keywords: string[];
    phrases: string[];
    cpvs: string[];
    cpvTrees: string[];
    regions: string[];
    budgetMin?: number;
    budgetMax?: number;
    orgCpvs: string[];
    orgRegions: string[];
    orgCapabilities: string[];
}

export interface MatchSubject {
    title: string;
    description: string | null;
    cpv_codes: string[];
    estimated_value: number | null;
    region_code: string | null;
    status: ProcurementStatus;
    submission_deadline: Date | null;
}

export interface BreakdownItem {
    key: 'cpv' | 'keywords' | 'budget' | 'geography' | 'deadline' | 'capability';
    label: string;
    score: number;
    max: number;
    detail: string;
}

export interface RuleScore {
    score: number;
    breakdown: BreakdownItem[];
    riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
    daysLeft: number | null;
}

const DAY_MS = 86_400_000;
const digits = (code: string) => code.split('-')[0] ?? '';

/**
 * Deterministic, explainable match score (0–100). Each factor reports its score and a
 * human-readable reason, so every number shown to users can answer "Why?".
 * `semanticSimilarity` (cosine of embeddings, when available) feeds the capability factor.
 */
export const scoreMatch = (subject: MatchSubject, criteria: MatchCriteria, semanticSimilarity: number | null, now = new Date()): RuleScore => {
    const breakdown: BreakdownItem[] = [];

    // CPV (30)
    const targetCpvs = [...criteria.cpvs, ...criteria.cpvTrees];
    const pool = targetCpvs.length ? targetCpvs : criteria.orgCpvs;
    let cpvScore = 15;
    let cpvDetail = 'No CPV criteria — neutral';
    if (pool.length && subject.cpv_codes.length) {
        const exact = subject.cpv_codes.find((c) => pool.includes(c));
        const treeHit = subject.cpv_codes.find((c) => criteria.cpvTrees.some((t) => digits(c).startsWith(digits(t).replace(/0+$/, '') || digits(t).slice(0, 2))));
        const group = subject.cpv_codes.find((c) => pool.some((p) => digits(p).slice(0, 5) === digits(c).slice(0, 5)));
        const division = subject.cpv_codes.find((c) => pool.some((p) => digits(p).slice(0, 2) === digits(c).slice(0, 2)));
        if (exact) [cpvScore, cpvDetail] = [30, `Exact CPV match (${exact})`];
        else if (treeHit) [cpvScore, cpvDetail] = [26, `CPV within selected category (${treeHit})`];
        else if (group) [cpvScore, cpvDetail] = [20, `Same CPV group (${group})`];
        else if (division) [cpvScore, cpvDetail] = [10, `Same CPV division (${division.slice(0, 2)})`];
        else [cpvScore, cpvDetail] = [0, 'No CPV overlap'];
    } else if (pool.length) {
        [cpvScore, cpvDetail] = [8, 'CPV data unavailable for this record'];
    }
    breakdown.push({ key: 'cpv', label: 'CPV fit', score: cpvScore, max: 30, detail: cpvDetail });

    // Keywords (25)
    const text = normalizeText(`${subject.title} ${subject.description ?? ''}`);
    const terms = [...criteria.keywords, ...criteria.phrases].map(normalizeText).filter((t) => t.length >= 2);
    let kwScore = 12;
    let kwDetail = 'No keyword criteria — neutral';
    if (terms.length) {
        const hits = terms.filter((t) => text.includes(t));
        const needed = Math.min(terms.length, 3);
        kwScore = Math.round(25 * Math.min(1, hits.length / needed));
        kwDetail = hits.length ? `Matches keywords: ${hits.slice(0, 5).join(', ')}` : 'No keywords found in title/description';
    }
    breakdown.push({ key: 'keywords', label: 'Keyword fit', score: kwScore, max: 25, detail: kwDetail });

    // Budget (15)
    const { budgetMin: min, budgetMax: max } = criteria;
    const value = subject.estimated_value;
    let bScore = 10;
    let bDetail = 'No budget range set — neutral';
    if (min !== undefined || max !== undefined) {
        if (value === null) [bScore, bDetail] = [6, 'Budget data unavailable'];
        else if ((min === undefined || value >= min) && (max === undefined || value <= max)) [bScore, bDetail] = [15, 'Budget inside project range'];
        else if ((min !== undefined && value >= min * 0.75 && value < min) || (max !== undefined && value <= max * 1.25 && value > max)) [bScore, bDetail] = [7, 'Budget slightly outside project range'];
        else [bScore, bDetail] = [0, 'Budget outside project range'];
    }
    breakdown.push({ key: 'budget', label: 'Budget fit', score: bScore, max: 15, detail: bDetail });

    // Geography (10)
    const regions = criteria.regions.length ? criteria.regions : criteria.orgRegions.filter((r) => /^[A-Z]{2}\d{2}$/.test(r));
    let gScore = 7;
    let gDetail = 'No geographic criteria — neutral';
    if (regions.length) {
        if (!subject.region_code) [gScore, gDetail] = [4, 'Location data unavailable'];
        else if (regions.includes(subject.region_code)) [gScore, gDetail] = [10, 'Located in a target region'];
        else [gScore, gDetail] = [0, 'Outside target regions'];
    }
    breakdown.push({ key: 'geography', label: 'Geographic fit', score: gScore, max: 10, detail: gDetail });

    // Deadline (10)
    let dScore = 3;
    let dDetail = 'Not an open competition';
    let daysLeft: number | null = null;
    if (subject.status === ProcurementStatus.ACTIVE && subject.submission_deadline) {
        daysLeft = Math.floor((subject.submission_deadline.getTime() - now.getTime()) / DAY_MS);
        if (daysLeft < 0) [dScore, dDetail] = [0, 'Deadline passed'];
        else if (daysLeft >= 21) [dScore, dDetail] = [10, `${daysLeft} days to prepare`];
        else if (daysLeft >= 14) [dScore, dDetail] = [8, `${daysLeft} days to prepare`];
        else if (daysLeft >= 7) [dScore, dDetail] = [5, `Only ${daysLeft} days to prepare`];
        else [dScore, dDetail] = [2, `Only ${daysLeft} days left`];
    } else if (subject.status === ProcurementStatus.UPCOMING) {
        [dScore, dDetail] = [8, 'Upcoming — time to prepare before the tender'];
    } else if (subject.status === ProcurementStatus.ACTIVE) {
        [dScore, dDetail] = [5, 'Deadline data unavailable'];
    }
    breakdown.push({ key: 'deadline', label: 'Deadline fit', score: dScore, max: 10, detail: dDetail });

    // Capability (10)
    let cScore = 5;
    let cDetail = 'Capability fit not assessed (complete the organization profile)';
    if (semanticSimilarity !== null) {
        cScore = Math.round(clamp(((semanticSimilarity - 0.2) / 0.4) * 10, 0, 10));
        cDetail = `Semantic similarity with project & company profile: ${Math.round(semanticSimilarity * 100)}%`;
    } else if (criteria.orgCapabilities.length) {
        const capTokens = new Set(criteria.orgCapabilities.flatMap(tokenize));
        const hits = tokenize(text).filter((t) => capTokens.has(t));
        cScore = Math.min(10, 3 + hits.length * 2);
        cDetail = hits.length ? `Mentions capabilities: ${Array.from(new Set(hits)).slice(0, 4).join(', ')}` : 'No explicit capability overlap';
    }
    breakdown.push({ key: 'capability', label: 'Capability fit', score: cScore, max: 10, detail: cDetail });

    const score = clamp(Math.round(breakdown.reduce((s, b) => s + b.score, 0)));
    const riskLevel: RuleScore['riskLevel'] = (daysLeft !== null && daysLeft < 7) || cpvScore === 0 ? 'HIGH' : (daysLeft !== null && daysLeft < 14) || bScore < 7 ? 'MEDIUM' : 'LOW';
    return { score, breakdown, riskLevel, daysLeft };
};
