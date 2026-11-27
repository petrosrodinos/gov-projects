import { z } from 'zod';
import { csv, paginationFields } from '@/shared/utils/pagination/pagination.utils';

export const AiUsageStatuses = ['success', 'cached', 'failed', 'blocked'] as const;
export type AiUsageStatus = (typeof AiUsageStatuses)[number];

export const AiUsageSortFields = ['created_at', 'cost', 'latency_ms', 'input_tokens', 'output_tokens'] as const;

const isoDay = z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
    .optional();

/** Filters shared by the usage log table, its CSV export and the report. */
const filterFields = {
    feature: csv(),
    model: csv(),
    status: z.enum(AiUsageStatuses).optional(),
    organization_id: z.string().uuid().optional(),
    user_id: z.string().uuid().optional(),
    /** Inclusive day range (UTC). */
    from: isoDay,
    to: isoDay,
    search: z.string().trim().max(100).optional(),
};

export const AiUsageLogQuerySchema = z
    .object({
        ...paginationFields,
        ...filterFields,
        order_by: z.enum(AiUsageSortFields).optional().default('created_at'),
        order: z.enum(['asc', 'desc']).optional().default('desc'),
    })
    .refine((q) => !q.from || !q.to || q.from <= q.to, { message: '"from" must be on or before "to"', path: ['from'] });
export type AiUsageLogQueryType = z.infer<typeof AiUsageLogQuerySchema>;

export const AiUsageReportQuerySchema = z.object({ days: z.coerce.number().int().min(1).max(365).optional().default(30) });
export type AiUsageReportQueryType = z.infer<typeof AiUsageReportQuerySchema>;

const limitValue = <T extends z.ZodNumber>(schema: T) => schema.nullable().optional();

export const UpdateAiLimitsSchema = z
    .object({
        ai_monthly_budget: limitValue(z.number().min(0).max(1_000_000)),
        ai_monthly_call_limit: limitValue(z.number().int().min(0).max(100_000_000)),
    })
    .refine((v) => v.ai_monthly_budget !== undefined || v.ai_monthly_call_limit !== undefined, { message: 'Provide at least one limit' });
export type UpdateAiLimitsType = z.infer<typeof UpdateAiLimitsSchema>;
