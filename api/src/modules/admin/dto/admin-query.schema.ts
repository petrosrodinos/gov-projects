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
