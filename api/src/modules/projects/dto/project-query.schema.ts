import { z } from 'zod';
import { MatchStatus, ProjectStatus } from 'generated/prisma';
import { paginationFields } from '@/shared/utils/pagination/pagination.utils';

export const ProjectQuerySchema = z.object({
    status: z.nativeEnum(ProjectStatus).optional(),
    search: z.string().max(100).optional(),
});
export type ProjectQueryType = z.infer<typeof ProjectQuerySchema>;

export const ProjectMatchesQuerySchema = z.object({
    ...paginationFields,
    min_score: z.coerce.number().int().min(0).max(100).optional(),
    status: z.nativeEnum(MatchStatus).optional(),
    active_only: z
        .enum(['true', 'false'])
        .optional()
        .transform((v) => v === 'true'),
    order_by: z.enum(['score', 'deadline', 'published_at', 'created_at']).optional().default('score'),
});
export type ProjectMatchesQueryType = z.infer<typeof ProjectMatchesQuerySchema>;

export const UpdateMatchSchema = z.object({ status: z.nativeEnum(MatchStatus) });
