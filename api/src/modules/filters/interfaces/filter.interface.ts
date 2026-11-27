import { z } from 'zod';
import { ContractType, ProcedureType, ProcurementStage, ProcurementStatus } from 'generated/prisma';

/** Fields a filter condition can target (generic — no country-specific fields). */
export const FilterFields = {
    KEYWORD: 'keyword',
    PHRASE: 'phrase',
    EXCLUDE_KEYWORD: 'exclude_keyword',
    CPV: 'cpv',
    CPV_TREE: 'cpv_tree',
    BUDGET: 'budget',
    AWARD_VALUE: 'award_value',
    REGION: 'region',
    NUTS: 'nuts',
    CITY: 'city',
    AUTHORITY: 'authority',
    AUTHORITY_TYPE: 'authority_type',
    AUTHORITY_NAME: 'authority_name',
    STATUS: 'status',
    STAGE: 'stage',
    PROCEDURE_TYPE: 'procedure_type',
    CONTRACT_TYPE: 'contract_type',
    PUBLISHED_AT: 'published_at',
    DEADLINE: 'deadline',
    AWARD_DATE: 'award_date',
    CONTRACT_DATE: 'contract_date',
} as const;
export type FilterField = (typeof FilterFields)[keyof typeof FilterFields];

export const FilterOperators = {
    IN: 'in',
    NOT_IN: 'not_in',
    CONTAINS_ANY: 'contains_any',
    CONTAINS_ALL: 'contains_all',
    GTE: 'gte',
    LTE: 'lte',
    BETWEEN: 'between',
    WITHIN_NEXT_DAYS: 'within_next_days',
    WITHIN_LAST_DAYS: 'within_last_days',
    AFTER_NOW: 'after_now',
} as const;
export type FilterOperator = (typeof FilterOperators)[keyof typeof FilterOperators];

const scalar = z.union([z.string(), z.number(), z.boolean()]);

export const FilterConditionSchema = z.object({
    field: z.enum(Object.values(FilterFields) as [FilterField, ...FilterField[]]),
    operator: z.enum(Object.values(FilterOperators) as [FilterOperator, ...FilterOperator[]]),
    value: z.union([scalar, z.array(scalar), z.object({ from: scalar.optional(), to: scalar.optional() })]).optional(),
});
export type FilterCondition = z.infer<typeof FilterConditionSchema>;

export interface FilterGroup {
    op: 'AND' | 'OR';
    conditions: (FilterCondition | FilterGroup)[];
}

export const FilterGroupSchema: z.ZodType<FilterGroup> = z.lazy(() =>
    z.object({
        op: z.enum(['AND', 'OR']),
        conditions: z.array(z.union([FilterConditionSchema, FilterGroupSchema])).max(50),
    }),
);

export const isGroup = (node: FilterCondition | FilterGroup): node is FilterGroup => 'conditions' in node;

export const EMPTY_FILTER: FilterGroup = { op: 'AND', conditions: [] };

/** Enum value lists used to validate enum conditions. */
export const ENUM_FIELD_VALUES: Partial<Record<FilterField, readonly string[]>> = {
    [FilterFields.STATUS]: Object.values(ProcurementStatus),
    [FilterFields.STAGE]: Object.values(ProcurementStage),
    [FilterFields.PROCEDURE_TYPE]: Object.values(ProcedureType),
    [FilterFields.CONTRACT_TYPE]: Object.values(ContractType),
};
