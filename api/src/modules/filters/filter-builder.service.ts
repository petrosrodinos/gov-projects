import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from 'generated/prisma';
import { normalizeText, cpvPrefix } from '@/shared/utils/text/text.utils';
import {
    ENUM_FIELD_VALUES,
    FilterCondition,
    FilterField,
    FilterFields,
    FilterGroup,
    FilterGroupSchema,
    FilterOperators,
    isGroup,
} from './interfaces/filter.interface';

const DAY_MS = 86_400_000;
const MAX_LIST = 200;

type Where = Prisma.OpportunityWhereInput;

const asArray = (value: unknown): string[] =>
    (Array.isArray(value) ? value : value === undefined || value === null || value === '' ? [] : [value]).map((v) => String(v).trim()).filter(Boolean).slice(0, MAX_LIST);

const asNumber = (value: unknown): number | undefined => {
    const n = Number(value);
    return value === undefined || value === null || value === '' || !Number.isFinite(n) ? undefined : n;
};

const asDate = (value: unknown): Date | undefined => {
    if (!value) return undefined;
    const d = new Date(String(value));
    return Number.isNaN(d.getTime()) ? undefined : d;
};

/**
 * Compiles user-defined AND/OR filter trees into Prisma where clauses — safe query
 * construction only (allow-listed fields/operators, typed values, no raw SQL). Used by
 * opportunity search, project matching, saved searches and AI natural-language search.
 */
@Injectable()
export class FilterBuilderService {
    parse(input: unknown): FilterGroup {
        if (input === undefined || input === null || input === '') return { op: 'AND', conditions: [] };
        let value = input;
        if (typeof input === 'string') {
            try {
                value = JSON.parse(input);
            } catch {
                throw new BadRequestException('Invalid filter definition (malformed JSON)');
            }
        }
        const parsed = FilterGroupSchema.safeParse(value);
        if (!parsed.success) throw new BadRequestException({ message: 'Invalid filter definition', errors: parsed.error.issues.slice(0, 5) });
        return parsed.data;
    }

    toOpportunityWhere(group: FilterGroup, depth = 0): Where {
        if (depth > 4) throw new BadRequestException('Filter nesting too deep');
        const parts = group.conditions.map((node) => (isGroup(node) ? this.toOpportunityWhere(node, depth + 1) : this.conditionToWhere(node))).filter((w): w is Where => !!w && Object.keys(w).length > 0);
        if (!parts.length) return {};
        if (parts.length === 1) return parts[0];
        return group.op === 'OR' ? { OR: parts } : { AND: parts };
    }

    /** Extracts plain keywords & CPVs from a tree (for scoring/explanations). */
    collect(group: FilterGroup): { keywords: string[]; phrases: string[]; excluded: string[]; cpvs: string[]; cpvTrees: string[]; regions: string[]; budgetMin?: number; budgetMax?: number } {
        const out = { keywords: [] as string[], phrases: [] as string[], excluded: [] as string[], cpvs: [] as string[], cpvTrees: [] as string[], regions: [] as string[], budgetMin: undefined as number | undefined, budgetMax: undefined as number | undefined };
        const walk = (g: FilterGroup) =>
            g.conditions.forEach((node) => {
                if (isGroup(node)) return walk(node);
                const values = asArray(node.value);
                switch (node.field) {
                    case FilterFields.KEYWORD:
                        out.keywords.push(...values);
                        break;
                    case FilterFields.PHRASE:
                        out.phrases.push(...values);
                        break;
                    case FilterFields.EXCLUDE_KEYWORD:
                        out.excluded.push(...values);
                        break;
                    case FilterFields.CPV:
                        out.cpvs.push(...values);
                        break;
                    case FilterFields.CPV_TREE:
                        out.cpvTrees.push(...values);
                        break;
                    case FilterFields.REGION:
                        out.regions.push(...values);
                        break;
                    case FilterFields.BUDGET: {
                        const range = this.range(node);
                        if (range.from !== undefined) out.budgetMin = range.from as number;
                        if (range.to !== undefined) out.budgetMax = range.to as number;
                        break;
                    }
                }
            });
        walk(group);
        return out;
    }

    private conditionToWhere(c: FilterCondition): Where | null {
        const values = asArray(c.value);
        switch (c.field) {
            case FilterFields.KEYWORD:
                return this.textWhere(values, c.operator === FilterOperators.CONTAINS_ALL ? 'AND' : 'OR');
            case FilterFields.PHRASE:
                return this.textWhere(values, 'OR');
            case FilterFields.EXCLUDE_KEYWORD: {
                const text = this.textWhere(values, 'OR');
                return text ? { NOT: text } : null;
            }
            case FilterFields.CPV:
                if (!values.length) return null;
                return c.operator === FilterOperators.NOT_IN ? { NOT: { cpv_codes: { hasSome: values } } } : { cpv_codes: { hasSome: values } };
            case FilterFields.CPV_TREE:
                // Hierarchy match on the main CPV prefix (indexed via main_cpv string).
                if (!values.length) return null;
                return { OR: values.map((code) => ({ main_cpv: { startsWith: cpvPrefix(code) } })) };
            case FilterFields.BUDGET:
                return this.numberWhere('estimated_value', c);
            case FilterFields.AWARD_VALUE:
                return this.numberWhere('award_value', c);
            case FilterFields.REGION:
                return this.inWhere('region_code', c, values);
            case FilterFields.NUTS:
                return values.length ? { OR: values.map((v) => ({ nuts_code: { startsWith: v.toUpperCase() } })) } : null;
            case FilterFields.CITY:
                return values.length ? { OR: values.map((v) => ({ city: { contains: v, mode: 'insensitive' as const } })) } : null;
            case FilterFields.AUTHORITY:
                return this.inWhere('authority_id', c, values);
            case FilterFields.AUTHORITY_TYPE:
                return values.length ? { authority: { authority_type: c.operator === FilterOperators.NOT_IN ? { notIn: values } : { in: values } } } : null;
            case FilterFields.AUTHORITY_NAME:
                return values.length ? { authority: { OR: values.map((v) => ({ normalized_name: { contains: normalizeText(v) } })) } } : null;
            case FilterFields.STATUS:
            case FilterFields.STAGE:
            case FilterFields.PROCEDURE_TYPE:
            case FilterFields.CONTRACT_TYPE:
                return this.enumWhere(c.field, c, values);
            case FilterFields.PUBLISHED_AT:
                return this.dateWhere('published_at', c);
            case FilterFields.DEADLINE:
                return this.dateWhere('submission_deadline', c);
            case FilterFields.AWARD_DATE:
                return this.dateWhere('award_date', c);
            case FilterFields.CONTRACT_DATE:
                return this.dateWhere('contract_date', c);
            default:
                return null;
        }
    }

    textWhere(terms: string[], op: 'AND' | 'OR'): Where | null {
        const clauses = terms
            .map((t) => t.trim())
            .filter((t) => t.length >= 2)
            .map((term) => ({
                OR: [{ normalized_title: { contains: normalizeText(term) } }, { description: { contains: term, mode: 'insensitive' as const } }],
            }));
        if (!clauses.length) return null;
        return clauses.length === 1 ? clauses[0] : op === 'AND' ? { AND: clauses } : { OR: clauses };
    }

    private inWhere(field: 'region_code' | 'authority_id', c: FilterCondition, values: string[]): Where | null {
        if (!values.length) return null;
        return { [field]: c.operator === FilterOperators.NOT_IN ? { notIn: values } : { in: values } } as Where;
    }

    private enumWhere(field: FilterField, c: FilterCondition, values: string[]): Where | null {
        const allowed = ENUM_FIELD_VALUES[field] ?? [];
        const valid = values.filter((v) => allowed.includes(v));
        if (!valid.length) return null;
        return { [field]: c.operator === FilterOperators.NOT_IN ? { notIn: valid } : { in: valid } } as Where;
    }

    private range(c: FilterCondition): { from?: number | string; to?: number | string } {
        if (c.operator === FilterOperators.BETWEEN && c.value && typeof c.value === 'object' && !Array.isArray(c.value)) {
            return { from: (c.value as any).from, to: (c.value as any).to };
        }
        if (c.operator === FilterOperators.GTE) return { from: c.value as any };
        if (c.operator === FilterOperators.LTE) return { to: c.value as any };
        return {};
    }

    private numberWhere(field: 'estimated_value' | 'award_value', c: FilterCondition): Where | null {
        const { from, to } = this.range(c);
        const gte = asNumber(from);
        const lte = asNumber(to);
        if (gte === undefined && lte === undefined) return null;
        return { [field]: { ...(gte !== undefined && { gte }), ...(lte !== undefined && { lte }) } } as Where;
    }

    private dateWhere(field: 'published_at' | 'submission_deadline' | 'award_date' | 'contract_date', c: FilterCondition): Where | null {
        const now = Date.now();
        switch (c.operator) {
            case FilterOperators.AFTER_NOW:
                return { [field]: { gt: new Date(now) } } as Where;
            case FilterOperators.WITHIN_NEXT_DAYS: {
                const days = asNumber(c.value) ?? 14;
                return { [field]: { gte: new Date(now), lte: new Date(now + days * DAY_MS) } } as Where;
            }
            case FilterOperators.WITHIN_LAST_DAYS: {
                const days = asNumber(c.value) ?? 30;
                return { [field]: { gte: new Date(now - days * DAY_MS) } } as Where;
            }
            default: {
                const { from, to } = this.range(c);
                const gte = asDate(from);
                const lte = asDate(to);
                if (!gte && !lte) return null;
                return { [field]: { ...(gte && { gte }), ...(lte && { lte }) } } as Where;
            }
        }
    }
}
