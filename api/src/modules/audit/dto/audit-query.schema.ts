import { z } from 'zod';
import { paginationFields } from '@/shared/utils/pagination/pagination.utils';

export const AuditQuerySchema = z.object({
    ...paginationFields,
    action: z.string().optional(),
    entity_id: z.string().uuid().optional(),
    user_id: z.string().uuid().optional(),
});

export type AuditQueryType = z.infer<typeof AuditQuerySchema>;
