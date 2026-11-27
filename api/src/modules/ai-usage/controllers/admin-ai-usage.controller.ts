import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { JwtGuard } from '@/shared/guards/jwt.guard';
import { PlatformAdminGuard } from '@/shared/guards/platform-admin.guard';
import { CurrentUser } from '@/shared/decorators/current-user.decorator';
import { ZodValidationPipe } from '@/shared/pipes/zod.validation.pipe';
import { AiUsageService } from '../ai-usage.service';
import { sendCsv } from '../utils/send-csv.utils';
import {
    AiUsageLogQuerySchema,
    AiUsageReportQuerySchema,
    UpdateAiLimitsSchema,
    type AiUsageLogQueryType,
    type AiUsageReportQueryType,
    type UpdateAiLimitsType,
} from '../dto/ai-usage-query.schema';

/** Platform-wide AI usage (all organizations) and per-organization monthly AI limits. */
@ApiTags('Platform admin · AI usage')
@ApiBearerAuth()
@Controller('admin')
@UseGuards(JwtGuard, PlatformAdminGuard)
export class AdminAiUsageController {
    constructor(private readonly usage: AiUsageService) {}

    @Get('ai-usage')
    @ApiOperation({ summary: 'AI usage report: totals, daily series, by feature/model/organization/user' })
    report(@Query(new ZodValidationPipe(AiUsageReportQuerySchema)) q: AiUsageReportQueryType) {
        return this.usage.report({}, q.days);
    }

    @Get('ai-usage/logs')
    @ApiOperation({ summary: 'Per-call AI usage log (filterable, sortable, paginated)' })
    logs(@Query(new ZodValidationPipe(AiUsageLogQuerySchema)) q: AiUsageLogQueryType) {
        return this.usage.logs({}, q);
    }

    @Get('ai-usage/logs/export')
    @ApiOperation({ summary: 'CSV export of the filtered AI usage log' })
    async export(@Query(new ZodValidationPipe(AiUsageLogQuerySchema)) q: AiUsageLogQueryType, @Res() res: Response) {
        sendCsv(res, await this.usage.exportCsv({}, q));
    }

    @Get('ai-usage/facets')
    @ApiOperation({ summary: 'Filter values (features, models, organizations, users) for the usage table' })
    facets() {
        return this.usage.facets({});
    }

    @Get('ai-usage/logs/:id')
    @ApiOperation({ summary: 'One AI usage record' })
    log(@Param('id', ParseUUIDPipe) id: string) {
        return this.usage.log({}, id);
    }

    @Get('organizations/:id/ai-usage')
    @ApiOperation({ summary: "One organization's AI usage report and month-to-date limits" })
    organizationReport(@Param('id', ParseUUIDPipe) id: string, @Query(new ZodValidationPipe(AiUsageReportQuerySchema)) q: AiUsageReportQueryType) {
        return this.usage.report({ organizationId: id }, q.days);
    }

    @Patch('organizations/:id/ai-limits')
    @ApiOperation({ summary: 'Set monthly AI budget (USD) and/or call limit for an organization; null removes a limit' })
    updateLimits(@Param('id', ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(UpdateAiLimitsSchema)) dto: UpdateAiLimitsType, @CurrentUser('id') actorId: string) {
        return this.usage.updateLimits(id, dto, actorId);
    }
}
