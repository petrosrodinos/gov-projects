import { z } from 'zod';

export interface PaginatedResponse<T> {
    data: T[];
    pagination: {
        total: number;
        page: number;
        limit: number;
        total_pages: number;
        has_next: boolean;
        has_prev: boolean;
    };
}

export const MAX_PAGE_SIZE = 100;

export const paginationFields = {
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).optional().default(25),
};

export const PaginationQuerySchema = z.object(paginationFields);
export type PaginationQueryType = z.infer<typeof PaginationQuerySchema>;

export const paginate = <T>(data: T[], total: number, page: number, limit: number): PaginatedResponse<T> => {
    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
        data,
        pagination: { total, page, limit, total_pages: totalPages, has_next: page < totalPages, has_prev: page > 1 },
    };
};

export const skipTake = (page: number, limit: number) => ({ skip: (page - 1) * limit, take: limit });

/** Comma-separated (or repeated) query value → trimmed string[]. */
export const csv = () =>
    z
        .union([z.string(), z.array(z.string())])
        .optional()
        .transform((v) =>
            v === undefined
                ? undefined
                : (Array.isArray(v) ? v : v.split(','))
                      .map((s) => s.trim())
                      .filter(Boolean),
        );

export const booleanString = () =>
    z
        .union([z.boolean(), z.enum(['true', 'false'])])
        .optional()
        .transform((v) => (v === undefined ? undefined : v === true || v === 'true'));

export const optionalNumber = () => z.coerce.number().optional();
export const optionalDate = () => z.coerce.date().optional();
