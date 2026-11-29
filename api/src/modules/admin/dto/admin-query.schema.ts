import { z } from 'zod';
import { AuthRole, SyncStatus } from 'generated/prisma';
import { paginationFields } from '@/shared/utils/pagination/pagination.utils';

export const AdminListQuerySchema = z.object({ ...paginationFields, search: z.string().max(100).optional() });
export type AdminListQueryType = z.infer<typeof AdminListQuerySchema>;

export const SyncJobQuerySchema = z.object({ ...paginationFields, source: z.string().max(40).optional(), status: z.nativeEnum(SyncStatus).optional() });
export type SyncJobQueryType = z.infer<typeof SyncJobQuerySchema>;

export const ErrorQuerySchema = z.object({ ...paginationFields, source: z.string().max(40).optional() });
export type ErrorQueryType = z.infer<typeof ErrorQuerySchema>;

export const UsageQuerySchema = z.object({ days: z.coerce.number().int().min(1).max(365).optional().default(30) });

export const UpdateUserSchema = z.object({ role: z.nativeEnum(AuthRole).optional(), is_active: z.boolean().optional() });
export type UpdateUserType = z.infer<typeof UpdateUserSchema>;

export const UpdateSourceSchema = z.object({ enabled: z.boolean() });

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD').refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date');
export const BACKFILL_DATASETS = ['notice', 'request', 'auction', 'contract', 'payment'] as const;
export const BACKFILL_MAX_DAYS = 731;

/** Manual historical backfill of a discovery source over an inclusive day window. */
export const BackfillSchema = z
    .object({
        date_from: isoDay,
        date_to: isoDay.optional(),
        datasets: z.array(z.enum(BACKFILL_DATASETS)).min(1).optional(),
    })
    .superRefine((v, ctx) => {
        const today = new Date().toISOString().slice(0, 10);
        const to = v.date_to ?? today;
        if (to > today) ctx.addIssue({ code: 'custom', path: ['date_to'], message: 'End date cannot be in the future' });
        if (v.date_from > to) ctx.addIssue({ code: 'custom', path: ['date_from'], message: 'Start date must be on or before the end date' });
        else if ((Date.parse(to) - Date.parse(v.date_from)) / 86_400_000 > BACKFILL_MAX_DAYS) ctx.addIssue({ code: 'custom', path: ['date_from'], message: `Window cannot exceed ${BACKFILL_MAX_DAYS} days` });
    });
export type BackfillType = z.infer<typeof BackfillSchema>;
