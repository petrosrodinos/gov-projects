import { Controller, Delete, Get, HttpCode, Logger, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { JwtGuard } from '@/shared/guards/jwt.guard';
import { CurrentUser } from '@/shared/decorators/current-user.decorator';
import { ORG_HEADER } from '@/shared/guards/org.guard';
import type { AuthUser } from '@/shared/interfaces/org-context.interface';
import { McpAuthGuard, type McpAuthUser } from './guards/mcp-auth.guard';
import type { McpAuthContext } from './interfaces/mcp.interface';
import { mcpResourceUrl } from './utils/mcp-oauth.utils';
import { McpServerService } from './services/mcp-server.service';
import { McpOAuthProviderService } from './oauth/mcp-oauth-provider.service';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Model Context Protocol endpoint (Streamable HTTP, stateless) that lets MCP clients such as
 * Claude operate the platform on the user's behalf, plus disconnecting MCP clients.
 */
@ApiTags('MCP')
@Controller('mcp')
export class McpController {
    private readonly logger = new Logger(McpController.name);

    constructor(
        private readonly servers: McpServerService,
        private readonly oauth: McpOAuthProviderService,
    ) {}

    @Post()
    @UseGuards(McpAuthGuard)
    @ApiBearerAuth()
    @ApiOperation({ summary: 'MCP JSON-RPC endpoint (Streamable HTTP). Authenticate with an OAuth access token from /oauth; optional X-Organization-Id selects the default organization.' })
    async handle(@Req() req: Request, @Res() res: Response, @CurrentUser() user: McpAuthUser) {
        const orgHeader = req.headers[ORG_HEADER];
        const auth: McpAuthContext = {
            userId: user.id,
            role: user.role,
            clientKey: user.client_key,
            defaultOrganizationId: typeof orgHeader === 'string' && UUID_RE.test(orgHeader) ? orgHeader : undefined,
            clientIp: req.ip,
        };

        const server = this.servers.createServer(auth);
        const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
        res.on('close', () => {
            void transport.close();
            void server.close();
        });

        try {
            await server.connect(transport);
            await transport.handleRequest(req, res, req.body);
        } catch (error) {
            this.logger.error(`MCP request failed: ${error?.message}`, error?.stack);
            if (!res.headersSent) res.status(500).json({ jsonrpc: '2.0', error: { code: -32603, message: 'Internal server error' }, id: null });
        }
    }

    @Get()
    @ApiOperation({ summary: 'Not supported: the MCP server is stateless (no server-initiated stream)' })
    stream(@Res() res: Response) {
        res.status(405).set('Allow', 'POST').json({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed' }, id: null });
    }

    @Delete()
    @ApiOperation({ summary: 'Not supported: the MCP server is stateless (no sessions to end)' })
    endSession(@Res() res: Response) {
        res.status(405).set('Allow', 'POST').json({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed' }, id: null });
    }

    @Get('info')
    @UseGuards(JwtGuard)
    @ApiBearerAuth()
    @ApiOperation({ summary: 'MCP endpoint URL and the tools available to the current user' })
    info(@CurrentUser() user: AuthUser) {
        const tools = this.servers.toolSummaries(user.role);
        return {
            mcp_url: mcpResourceUrl(),
            transport: 'streamable-http',
            tool_count: tools.length,
            tools,
        };
    }

    @Delete('tokens')
    @UseGuards(JwtGuard)
    @HttpCode(200)
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Disconnect every MCP client of the current user (revokes their OAuth access and refresh tokens)' })
    revokeTokens(@CurrentUser('id') userId: string) {
        return this.oauth.revokeAll(userId);
    }
}

