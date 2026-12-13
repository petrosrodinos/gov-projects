import type { McpToolDefinition } from '../interfaces/mcp.interface';
import { accountTools } from './account.tools';
import { adminTools } from './admin.tools';
import { marketTools } from './market.tools';
import { opportunityTools } from './opportunities.tools';
import { projectTools } from './projects.tools';
import { workspaceTools } from './workspace.tools';

/**
 * Every MCP tool. Authentication flows (login, register, token refresh, password reset/change,
 * account deletion, waitlist) and billing (Stripe) are deliberately excluded.
 */
export const MCP_TOOLS: McpToolDefinition[] = [...accountTools, ...opportunityTools, ...projectTools, ...marketTools, ...workspaceTools, ...adminTools];
