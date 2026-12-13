import { z } from 'zod';
import { Language } from 'generated/prisma';

/** Reusable argument schemas for MCP tool definitions. */

export const uuid = (what = 'id') => z.string().uuid().describe(`${what} (UUID)`);

export const page = z.number().int().min(1).optional().describe('Page number, starting at 1 (default 1)');
export const limit = z.number().int().min(1).max(100).optional().describe('Page size, 1-100 (default 25)');
export const pagination = { page, limit };

export const language = z.nativeEnum(Language).optional().describe("Output language for AI-generated text: 'el' (Greek) or 'en' (English). Defaults to the user's preference");

export const isoDate = (what: string) => z.string().describe(`${what} (ISO date, e.g. 2026-01-31)`);

export const stringList = (what: string) => z.array(z.string()).optional().describe(what);

export const enumList = <T extends Record<string, string>>(e: T, what: string) =>
    z
        .array(z.nativeEnum(e))
        .optional()
        .describe(`${what}. Any of: ${Object.values(e).join(', ')}`);

/** Description of the AND/OR filter tree accepted by opportunity searches and project filters. */
export const FILTER_TREE_DESCRIPTION =
    'AND/OR filter tree: { "op": "AND"|"OR", "conditions": [ { "field", "operator", "value" } | nested group ] }. ' +
    'Fields: keyword, phrase, exclude_keyword, cpv, cpv_tree, budget, award_value, region, nuts, city, authority, authority_type, authority_name, ' +
    'status, stage, procedure_type, contract_type, published_at, deadline, award_date, contract_date. ' +
    'Operators: in, not_in, contains_any, contains_all, gte, lte, between ({from,to}), within_next_days, within_last_days, after_now. ' +
    'Example: {"op":"AND","conditions":[{"field":"cpv_tree","operator":"in","value":["72000000-5"]},{"field":"budget","operator":"lte","value":100000}]}';

export const filterTree = z.record(z.string(), z.unknown()).describe(FILTER_TREE_DESCRIPTION);
