import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { OrgRole } from 'generated/prisma';
import { JwtGuard } from '@/shared/guards/jwt.guard';
import { OrgGuard } from '@/shared/guards/org.guard';
import { OrgRoles } from '@/shared/decorators/org-roles.decorator';
import { CurrentOrg } from '@/shared/decorators/current-org.decorator';
import { CurrentUser } from '@/shared/decorators/current-user.decorator';
import { ZodValidationPipe } from '@/shared/pipes/zod.validation.pipe';
import type { OrgContext } from '@/shared/interfaces/org-context.interface';
import { OpportunitiesService } from './opportunities.service';
import { OpportunityQuerySchema, type OpportunityQueryType } from './dto/opportunity-query.schema';
import { BidDecisionDto, UpdateTrackingDto } from './dto/update-tracking.dto';

@ApiTags('Opportunities')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Organization-Id', required: true })
@Controller('opportunities')
@UseGuards(JwtGuard, OrgGuard)
export class OpportunitiesController {
    constructor(private readonly opportunities: OpportunitiesService) {}

    @Get()
    @ApiOperation({ summary: 'Search opportunities (quick filters + AND/OR filter tree, server-side pagination)' })
    @ApiQuery({ name: 'filter', required: false, description: 'JSON filter tree { op, conditions }' })
    findAll(@CurrentOrg('id') orgId: string, @CurrentUser('id') userId: string, @Query(new ZodValidationPipe(OpportunityQuerySchema)) query: OpportunityQueryType) {
        return this.opportunities.findAll(orgId, userId, query);
    }

    @Get(':id')
    @ApiOperation({ summary: 'Opportunity detail with provenance, documents, analyses and workspace state' })
    findOne(@CurrentOrg('id') orgId: string, @Param('id', ParseUUIDPipe) id: string) {
        return this.opportunities.findOne(orgId, id);
    }

    @Get(':id/history')
    @ApiOperation({ summary: 'Comparable historical competitions, prices and winners' })
    history(@Param('id', ParseUUIDPipe) id: string, @Query('months') months?: string) {
        return this.opportunities.history(id, months === undefined || months === '' || Number.isNaN(Number(months)) ? 36 : Number(months) === 0 ? 0 : Math.min(120, Math.max(6, Number(months))));
    }

    @Get(':id/activity')
    activity(@CurrentOrg('id') orgId: string, @Param('id', ParseUUIDPipe) id: string) {
        return this.opportunities.activity(orgId, id);
    }

    @Patch(':id/tracking')
    @OrgRoles(OrgRole.MEMBER)
    @ApiOperation({ summary: 'Save, assign or move through the internal workflow' })
    updateTracking(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTrackingDto) {
        return this.opportunities.updateTracking(org, userId, id, dto);
    }

    @Post(':id/decision')
    @OrgRoles(OrgRole.MEMBER)
    @ApiOperation({ summary: 'Record the team bid / no-bid decision' })
    decide(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: BidDecisionDto) {
        return this.opportunities.decide(org, userId, id, dto);
    }
}
