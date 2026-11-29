import { z } from 'zod';
import { ConsultationStatus, ContractType, ProcedureType } from 'generated/prisma';
import { booleanString, csv, paginationFields } from '@/shared/utils/pagination/pagination.utils';

const enumList = <T extends Record<string, string>>(e: T) => csv().pipe(z.array(z.nativeEnum(e)).optional());

export const HistoricalQuerySchema = z.object({
    ...paginationFields,
    q: z.string().max(200).optional(),
    cpv: csv(),
    authority_id: csv(),
    supplier_id: z.string().uuid().optional(),
    region: csv(),
    min_value: z.coerce.number().min(0).optional(),
    max_value: z.coerce.number().min(0).optional(),
    date_from: z.coerce.date().optional(),
    date_to: z.coerce.date().optional(),
    procedure_type: enumList(ProcedureType),
    contract_type: enumList(ContractType),
    project_id: z.string().uuid().optional(),
    order_by: z.enum(['date', 'value']).optional().default('date'),
    order_direction: z.enum(['asc', 'desc']).optional().default('desc'),
});
export type HistoricalQueryType = z.infer<typeof HistoricalQuerySchema>;

export const HistoricalStatsQuerySchema = HistoricalQuerySchema.extend({
    dataset: z.enum(['contracts', 'awards']).optional().default('contracts'),
});
export type HistoricalStatsQueryType = z.infer<typeof HistoricalStatsQuerySchema>;

export const AnalyticsQuerySchema = z.object({
    /** Look-back window in months; 0 = all time. */
    months: z.coerce.number().int().min(0).max(120).optional().default(0),
    project_id: z.string().uuid().optional(),
    cpv: csv(),
    region: csv(),
    level: z.coerce.number().int().refine((v) => [2, 3, 5, 8].includes(v)).optional().default(3),
    limit: z.coerce.number().int().min(1).max(50).optional().default(15),
});
export type AnalyticsQueryType = z.infer<typeof AnalyticsQuerySchema>;

export const CompetitorQuerySchema = z.object({
    months: z.coerce.number().int().min(1).max(120).optional().default(24),
    project_id: z.string().uuid().optional(),
    opportunity_id: z.string().uuid().optional(),
    cpv: csv(),
    region: csv(),
    limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});
export type CompetitorQueryType = z.infer<typeof CompetitorQuerySchema>;

export const ConsultationQuerySchema = z.object({
    ...paginationFields,
    q: z.string().max(200).optional(),
    status: enumList(ConsultationStatus),
    cpv: csv(),
    authority_id: csv(),
    published_from: z.coerce.date().optional(),
    published_to: z.coerce.date().optional(),
    project_id: z.string().uuid().optional(),
    saved: booleanString().describe("Only consultations the organization saved"),
    order_by: z.enum(['published_at', 'deadline']).optional().default('published_at'),
});
export type ConsultationQueryType = z.infer<typeof ConsultationQuerySchema>;

export const CpvSearchQuerySchema = z.object({
    q: z.string().max(100).optional(),
    limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

/** `limit` omitted => return every row (used by the frontend entity comboboxes). */
export const LookupQuerySchema = z.object({
    q: z.string().max(100).optional(),
    limit: z.coerce.number().int().min(1).max(50).optional(),
});
