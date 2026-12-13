import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiExcludeEndpoint, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtGuard } from '@/shared/guards/jwt.guard';
import { CurrentUser } from '@/shared/decorators/current-user.decorator';
import { McpAuthorizationDecisionDto } from './dto/mcp-authorization-decision.dto';
import { MCP_OAUTH_SCOPE, MCP_SERVER_NAME } from './mcp.constants';
import { McpOAuthProviderService } from './oauth/mcp-oauth-provider.service';
import { mcpResourceUrl, oauthIssuer } from './utils/mcp-oauth.utils';

/**
 * OAuth for the MCP endpoint. The authorization server itself (discovery, registration,
 * authorize, token, revocation) is oidc-provider mounted at `/oauth` by McpOAuthMiddleware;
 * this controller adds the protected resource metadata and the consent step used by the app.
 */
@ApiTags('MCP OAuth')
@Controller()
export class McpOAuthController {
    constructor(private readonly oauth: McpOAuthProviderService) {}

    @Get(['.well-known/oauth-protected-resource', '.well-known/oauth-protected-resource/mcp'])
    @ApiOperation({ summary: 'OAuth protected resource metadata for the MCP endpoint (RFC 9728)' })
    protectedResource() {
        return {
            resource: mcpResourceUrl(),
            authorization_servers: [oauthIssuer()],
            scopes_supported: [MCP_OAUTH_SCOPE],
            bearer_methods_supported: ['header'],
            resource_name: MCP_SERVER_NAME,
        };
    }

    @Get('mcp/oauth/interactions/:uid')
    @UseGuards(JwtGuard)
    @ApiBearerAuth()
    @ApiExcludeEndpoint()
    details(@Param('uid') uid: string) {
        return this.oauth.authorizationDetails(uid);
    }

    @Post('mcp/oauth/interactions/:uid')
    @HttpCode(200)
    @UseGuards(JwtGuard)
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Consent decision of the signed-in user; returns the URL that continues the OAuth flow' })
    decide(@Param('uid') uid: string, @CurrentUser('id') userId: string, @Body() body: McpAuthorizationDecisionDto) {
        return this.oauth.decide(uid, userId, body.approve);
    }
}
