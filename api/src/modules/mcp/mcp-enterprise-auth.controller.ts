import { Body, Controller, Delete, Get, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { OrgRole } from 'generated/prisma';
import { JwtGuard } from '@/shared/guards/jwt.guard';
import { OrgGuard } from '@/shared/guards/org.guard';
import { OrgRoles } from '@/shared/decorators/org-roles.decorator';
import { CurrentOrg } from '@/shared/decorators/current-org.decorator';
import { CurrentUser } from '@/shared/decorators/current-user.decorator';
import { SetMcpTrustedIssuerDto } from './dto/mcp-trusted-issuer.dto';
import { McpTrustedIssuerService } from './services/mcp-trusted-issuer.service';

/** Organization admins choose the identity provider their members can connect AI assistants with. */
@ApiTags('MCP')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Organization-Id', required: true })
@Controller('mcp/enterprise-auth')
@UseGuards(JwtGuard, OrgGuard)
@OrgRoles(OrgRole.ADMIN)
export class McpEnterpriseAuthController {
    constructor(private readonly trustedIssuers: McpTrustedIssuerService) {}

    @Get()
    @ApiOperation({ summary: 'Enterprise Managed Authorization settings of the organization (admins)' })
    get(@CurrentOrg('id') organizationId: string) {
        return this.trustedIssuers.get(organizationId);
    }

    @Put()
    @ApiOperation({ summary: 'Trust an identity provider (issuer) for AI assistant sign-in, e.g. Claude (admins)' })
    set(@CurrentOrg('id') organizationId: string, @CurrentUser('id') userId: string, @Body() dto: SetMcpTrustedIssuerDto) {
        return this.trustedIssuers.set(organizationId, userId, dto.issuer);
    }

    @Delete()
    @ApiOperation({ summary: 'Stop trusting the identity provider; connections made through it stop working immediately (admins)' })
    remove(@CurrentOrg('id') organizationId: string, @CurrentUser('id') userId: string) {
        return this.trustedIssuers.remove(organizationId, userId);
    }
}
