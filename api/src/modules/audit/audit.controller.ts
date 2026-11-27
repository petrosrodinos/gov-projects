import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { OrgRole } from 'generated/prisma';
import { JwtGuard } from '@/shared/guards/jwt.guard';
import { OrgGuard } from '@/shared/guards/org.guard';
import { OrgRoles } from '@/shared/decorators/org-roles.decorator';
import { CurrentOrg } from '@/shared/decorators/current-org.decorator';
import { ZodValidationPipe } from '@/shared/pipes/zod.validation.pipe';
import { AuditService } from './audit.service';
import { AuditQuerySchema, type AuditQueryType } from './dto/audit-query.schema';

@ApiTags('Audit log')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Organization-Id', required: true })
@Controller('audit-logs')
@UseGuards(JwtGuard, OrgGuard)
export class AuditController {
    constructor(private readonly auditService: AuditService) {}

    @Get()
    @OrgRoles(OrgRole.ADMIN)
    @ApiOperation({ summary: 'List organization audit log (admins)' })
    findAll(@CurrentOrg('id') orgId: string, @Query(new ZodValidationPipe(AuditQuerySchema)) query: AuditQueryType) {
        return this.auditService.findForOrganization(orgId, query);
    }
}
