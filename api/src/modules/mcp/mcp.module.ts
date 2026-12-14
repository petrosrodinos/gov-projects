import { MiddlewareConsumer, Module, NestModule, RequestMethod } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from '@/core/databases/prisma/prisma.module';
import { McpController } from './mcp.controller';
import { McpOAuthController } from './mcp-oauth.controller';
import { McpEnterpriseAuthController } from './mcp-enterprise-auth.controller';
import { McpAuthGuard } from './guards/mcp-auth.guard';
import { McpOAuthMiddleware } from './oauth/mcp-oauth.middleware';
import { McpOAuthProviderService } from './oauth/mcp-oauth-provider.service';
import { McpEnterpriseAuthService } from './oauth/mcp-enterprise-auth.service';
import { McpTrustedIssuerService } from './services/mcp-trusted-issuer.service';
import { McpApiClientService } from './services/mcp-api-client.service';
import { McpOrganizationContextService } from './services/mcp-organization-context.service';
import { McpServerService } from './services/mcp-server.service';
import { McpTokenService } from './services/mcp-token.service';

/**
 * MCP server exposing the platform (minus authentication flows) as tools for AI clients, secured
 * with OAuth 2.1 by an oidc-provider authorization server mounted at `/oauth`, including
 * Enterprise Managed Authorization (identity assertions from an issuer an organization trusts).
 */
@Module({
    imports: [PrismaModule, JwtModule.register({})],
    controllers: [McpController, McpOAuthController, McpEnterpriseAuthController],
    providers: [McpOAuthProviderService, McpEnterpriseAuthService, McpTrustedIssuerService, McpAuthGuard, McpTokenService, McpOrganizationContextService, McpApiClientService, McpServerService],
})
export class McpModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
        // The middleware only handles /oauth/* and the discovery aliases; every other request passes through.
        consumer.apply(McpOAuthMiddleware).forRoutes({ path: '{*path}', method: RequestMethod.ALL });
    }
}
