import { z } from 'zod';
import { BackfillDayStatus } from 'generated/prisma';
import { paginationFields } from '@/shared/utils/pagination/pagination.utils';
import { BACKFILL_DATASETS } from '@/modules/ingestion/services/backfill.service';

const MAX_WINDOW_DAYS = 3660;
const isoDay = z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
    .refine((v) => !Number.isNaN(Date.parse(v)) && v >= '2000-01-01', 'Invalid date');
const today = () => new Date().toISOString().slice(0, 10);

const fields = {
    name: z.string().trim().max(80).nullish(),
    date_from: isoDay,
    date_to: isoDay,
    datasets: z.array(z.enum(BACKFILL_DATASETS)).min(1, 'Select at least one dataset'),
    newest_first: z.boolean(),
    requests_per_minute: z.number().int().min(1).max(330),
    slice_pages: z.number().int().min(20).max(500),
    max_day_attempts: z.number().int().min(1).max(10),
    relink_when_done: z.boolean(),
};

const checkRange = (v: { date_from?: string; date_to?: string }, ctx: z.RefinementCtx) => {
    if (v.date_to && v.date_to > today()) ctx.addIssue({ code: 'custom', path: ['date_to'], message: 'End date cannot be in the future' });
    if (v.date_from && v.date_to) {
        if (v.date_from > v.date_to) ctx.addIssue({ code: 'custom', path: ['date_from'], message: 'Start date must be on or before the end date' });
        else if ((Date.parse(v.date_to) - Date.parse(v.date_from)) / 86_400_000 > MAX_WINDOW_DAYS) ctx.addIssue({ code: 'custom', path: ['date_from'], message: `Window cannot exceed ${MAX_WINDOW_DAYS} days` });
    }
};

export const CreateBackfillSchema = z
    .object({
        source_code: z.string().max(40).default('KIMDIS'),
        name: fields.name,
        date_from: fields.date_from,
        date_to: fields.date_to.optional(),
        datasets: fields.datasets,
        newest_first: fields.newest_first.default(true),
        requests_per_minute: fields.requests_per_minute.default(40),
        slice_pages: fields.slice_pages.default(100),
        max_day_attempts: fields.max_day_attempts.default(3),
        relink_when_done: fields.relink_when_done.default(true),
    })
    .superRefine((v, ctx) => checkRange({ date_from: v.date_from, date_to: v.date_to ?? today() }, ctx));
export type CreateBackfillType = z.infer<typeof CreateBackfillSchema>;

export const UpdateBackfillSchema = z
    .object({
        name: fields.name,
        date_from: fields.date_from.optional(),
        date_to: fields.date_to.optional(),
        datasets: fields.datasets.optional(),
        newest_first: fields.newest_first.optional(),
        requests_per_minute: fields.requests_per_minute.optional(),
        slice_pages: fields.slice_pages.optional(),
        max_day_attempts: fields.max_day_attempts.optional(),
        relink_when_done: fields.relink_when_done.optional(),
    })
    .superRefine((v, ctx) => checkRange(v, ctx));
export type UpdateBackfillType = z.infer<typeof UpdateBackfillSchema>;

export const BackfillListQuerySchema = z.object({ ...paginationFields });
export type BackfillListQueryType = z.infer<typeof BackfillListQuerySchema>;

export const BackfillDaysQuerySchema = z.object({ ...paginationFields, dataset: z.string().max(30).optional(), status: z.nativeEnum(BackfillDayStatus).optional() });
export type BackfillDaysQueryType = z.infer<typeof BackfillDaysQuerySchema>;

export const BackfillMonthlyQuerySchema = z.object({ dataset: z.string().max(30), months: z.coerce.number().int().min(1).max(120).default(24) });
export type BackfillMonthlyQueryType = z.infer<typeof BackfillMonthlyQuerySchema>;

export const RetryFailedSchema = z.object({ dataset: z.string().max(30).optional() });
export type RetryFailedType = z.infer<typeof RetryFailedSchema>;
