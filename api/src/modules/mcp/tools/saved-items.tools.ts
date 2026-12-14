import { z } from 'zod';
import type { McpToolDefinition } from '../interfaces/mcp.interface';
import { uuid } from './mcp-tool.schemas';

const type = z.enum(['opportunity', 'consultation', 'award', 'contract']).describe('Kind of item to save');

/** Saved items: one save / unsave pair for opportunities, consultations, awards and contracts. */
export const savedItemTools: McpToolDefinition[] = [
    {
        name: 'save_item',
        title: 'Save item',
        description: 'Save an opportunity, consultation, award or contract for the organization. Idempotent. List saved ones with the `saved` filter of the matching search tool. Requires MEMBER role.',
        method: 'PUT',
        path: 'saved-items/:type/:id',
        scope: 'org',
        input: { type, id: uuid('Id of the item to save') },
    },
    {
        name: 'unsave_item',
        title: 'Remove item from saved',
        description: 'Remove an opportunity, consultation, award or contract from the organization’s saved items. Idempotent. Requires MEMBER role.',
        method: 'DELETE',
        path: 'saved-items/:type/:id',
        scope: 'org',
        input: { type, id: uuid('Id of the item to remove') },
    },
];
