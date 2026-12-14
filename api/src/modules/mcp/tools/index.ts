import type { McpToolDefinition } from '../interfaces/mcp.interface';
import { accountTools } from './account.tools';
import { marketTools } from './market.tools';
import { savedItemTools } from './saved-items.tools';
import { opportunityTools } from './opportunities.tools';
import { projectTools } from './projects.tools';
import { workspaceTools } from './workspace.tools';

/**
 * Every MCP tool. Authentication flows (login, register, token refresh, password reset/change,
 * account deletion, waitlist), billing (Stripe) and platform administration are deliberately excluded.
 */
export const MCP_TOOLS: McpToolDefinition[] = [...accountTools, ...opportunityTools, ...projectTools, ...marketTools, ...savedItemTools, ...workspaceTools];
