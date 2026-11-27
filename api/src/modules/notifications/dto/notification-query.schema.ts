import { z } from 'zod';
import { NotificationType } from 'generated/prisma';
import { booleanString, paginationFields } from '@/shared/utils/pagination/pagination.utils';

export const NotificationQuerySchema = z.object({
    ...paginationFields,
    unread: booleanString(),
    type: z.nativeEnum(NotificationType).optional(),
    project_id: z.string().uuid().optional(),
});
export type NotificationQueryType = z.infer<typeof NotificationQuerySchema>;
