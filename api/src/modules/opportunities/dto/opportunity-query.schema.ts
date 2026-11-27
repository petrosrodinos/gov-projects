import { z } from 'zod';
import { ContractType, ProcedureType, ProcurementStage, ProcurementStatus, WorkflowStatus } from 'generated/prisma';
import { booleanString, csv, paginationFields } from '@/shared/utils/pagination/pagination.utils';

const enumList = <T extends Record<string, string>>(e: T) => csv().pipe(z.array(z.nativeEnum(e)).optional());

export const OpportunityQuerySchema = z.object({
    ...paginationFields,
    q: z.string().max(200).optional(),
    status: enumList(ProcurementStatus),
    stage: enumList(ProcurementStage),
    procedure_type: enumList(ProcedureType),
    contract_type: enumList(ContractType),
    cpv: csv(),
    region: csv(),
    authority_id: csv(),
    min_budget: z.coerce.number().min(0).optional(),
    max_budget: z.coerce.number().min(0).optional(),
    deadline_from: z.coerce.date().optional(),
    deadline_to: z.coerce.date().optional(),
    published_from: z.coerce.date().optional(),
    published_to: z.coerce.date().optional(),
    project_id: z.string().uuid().optional(),
    min_score: z.coerce.number().int().min(0).max(100).optional(),
    saved: booleanString(),
    assigned_to_me: booleanString(),
    workflow_status: enumList(WorkflowStatus),
    biddable: booleanString().describe('Only ACTIVE opportunities with a future deadline'),
    /** JSON filter tree (AND/OR) — see FilterGroup. */
    filter: z.string().max(20_000).optional(),
    order_by: z.enum(['published_at', 'deadline', 'value', 'score', 'relevance']).optional().default('published_at'),
    order_direction: z.enum(['asc', 'desc']).optional(),
});
export type OpportunityQueryType = z.infer<typeof OpportunityQuerySchema>;
