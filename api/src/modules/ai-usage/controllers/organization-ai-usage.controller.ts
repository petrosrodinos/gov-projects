import { Controller, Get, Param, ParseUUIDPipe, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { OrgRole } from 'generated/prisma';
import { JwtGuard } from '@/shared/guards/jwt.guard';
import { OrgGuard } from '@/shared/guards/org.guard';
import { OrgRoles } from '@/shared/decorators/org-roles.decorator';
import { CurrentOrg } from '@/shared/decorators/current-org.decorator';
import { ZodValidationPipe } from '@/shared/pipes/zod.validation.pipe';
import { AiUsageService } from '../ai-usage.service';
import { sendCsv } from '../utils/send-csv.utils';
import { AiUsageLogQuerySchema, AiUsageReportQuerySchema, type AiUsageLogQueryType, type AiUsageReportQueryType } from '../dto/ai-usage-query.schema';

/**
 * The active organization's own AI usage. Reports, logs and exports are for owners/admins;
 * the month-to-date quota is readable by every member so the UI can explain paused AI features.
 */
@ApiTags('Organization · AI usage')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Organization-Id', required: true })
@Controller('organizations/current/ai-usage')
@UseGuards(JwtGuard, OrgGuard)
export class OrganizationAiUsageController {
    constructor(private readonly usage: AiUsageService) {}

    @Get('quota')
    @ApiOperation({ summary: 'Month-to-date AI spend and calls against the organization limits' })
    quota(@CurrentOrg('id') orgId: string) {
        return this.usage.quotaStatus(orgId);
    }

    @Get()
    @OrgRoles(OrgRole.ADMIN)
    @ApiOperation({ summary: 'AI usage report for the organization (admins)' })
    report(@CurrentOrg('id') orgId: string, @Query(new ZodValidationPipe(AiUsageReportQuerySchema)) q: AiUsageReportQueryType) {
        return this.usage.report({ organizationId: orgId }, q.days);
    }

    @Get('logs')
    @OrgRoles(OrgRole.ADMIN)
    @ApiOperation({ summary: 'Per-call AI usage log for the organization (admins)' })
    logs(@CurrentOrg('id') orgId: string, @Query(new ZodValidationPipe(AiUsageLogQuerySchema)) q: AiUsageLogQueryType) {
        return this.usage.logs({ organizationId: orgId }, q);
    }

    @Get('logs/export')
    @OrgRoles(OrgRole.ADMIN)
    @ApiOperation({ summary: 'CSV export of the organization AI usage log (admins)' })
    async export(@CurrentOrg('id') orgId: string, @Query(new ZodValidationPipe(AiUsageLogQuerySchema)) q: AiUsageLogQueryType, @Res() res: Response) {
        sendCsv(res, await this.usage.exportCsv({ organizationId: orgId }, q));
    }

    @Get('facets')
    @OrgRoles(OrgRole.ADMIN)
    @ApiOperation({ summary: 'Filter values for the organization usage table (admins)' })
    facets(@CurrentOrg('id') orgId: string) {
        return this.usage.facets({ organizationId: orgId });
    }

    @Get('logs/:id')
    @OrgRoles(OrgRole.ADMIN)
    @ApiOperation({ summary: 'One AI usage record of the organization (admins)' })
    log(@CurrentOrg('id') orgId: string, @Param('id', ParseUUIDPipe) id: string) {
        return this.usage.log({ organizationId: orgId }, id);
    }
}
