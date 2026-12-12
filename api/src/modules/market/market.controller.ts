import { Body, Controller, Get, HttpCode, Param, ParseEnumPipe, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtGuard } from '@/shared/guards/jwt.guard';
import { OrgGuard } from '@/shared/guards/org.guard';
import { Language, OrgRole } from 'generated/prisma';
import { AiLanguageDto } from '@/modules/ai/dto/ai-language.dto';
import { OrgRoles } from '@/shared/decorators/org-roles.decorator';
import { CurrentOrg } from '@/shared/decorators/current-org.decorator';
import { CurrentUser } from '@/shared/decorators/current-user.decorator';
import { PaginationQuerySchema, type PaginationQueryType } from '@/shared/utils/pagination/pagination.utils';
import { ZodValidationPipe } from '@/shared/pipes/zod.validation.pipe';
import {
    AnalyticsQuerySchema,
    CompetitorQuerySchema,
    ConsultationQuerySchema,
    CpvSearchQuerySchema,
    HistoricalQuerySchema,
    HistoricalStatsQuerySchema,
    LookupQuerySchema,
    NetworkEgoQuerySchema,
    NetworkNodeQuerySchema,
    NetworkQuerySchema,
    type AnalyticsQueryType,
    type NetworkEgoQueryType,
    type NetworkNodeQueryType,
    type NetworkQueryType,
    type CompetitorQueryType,
    type ConsultationQueryType,
    type HistoricalQueryType,
    type HistoricalStatsQueryType,
} from './dto/market-query.schema';
import { HistoricalService } from './services/historical.service';
import { AnalyticsService } from './services/analytics.service';
import { CompetitorsService } from './services/competitors.service';
import { ConsultationsService } from './services/consultations.service';
import { ConsultationCommentsService } from './services/consultation-comments.service';
import { UpdateConsultationTrackingDto } from './dto/update-consultation-tracking.dto';
import type { OrgContext } from '@/shared/interfaces/org-context.interface';
import { ReferenceService } from './services/reference.service';
import { NetworkService } from './services/network.service';

@ApiTags('Market intelligence')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Organization-Id', required: true })
@Controller()
@UseGuards(JwtGuard, OrgGuard)
export class MarketController {
    constructor(
        private readonly historical: HistoricalService,
        private readonly analytics: AnalyticsService,
        private readonly competitors: CompetitorsService,
        private readonly consultations: ConsultationsService,
        private readonly consultationComments: ConsultationCommentsService,
        private readonly network: NetworkService,
    ) {}

    @Get('consultations')
    @ApiOperation({ summary: 'Preliminary market consultations' })
    listConsultations(@CurrentOrg('id') orgId: string, @Query(new ZodValidationPipe(ConsultationQuerySchema)) q: ConsultationQueryType) {
        return this.consultations.findAll(orgId, q);
    }

    @Get('consultations/:id')
    consultation(@CurrentOrg('id') orgId: string, @Param('id', ParseUUIDPipe) id: string) {
        return this.consultations.findOne(id, orgId);
    }

    @Patch('consultations/:id/tracking')
    @OrgRoles(OrgRole.MEMBER)
    @ApiOperation({ summary: 'Save or unsave a consultation (same tracking as opportunities)' })
    updateConsultationTracking(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateConsultationTrackingDto) {
        return this.consultations.setSaved(org, userId, id, dto.is_saved);
    }

    @Get('consultations/:id/comments')
    @ApiOperation({ summary: 'Public comments submitted on a consultation (copied from the official portal, newest first)' })
    listConsultationComments(@Param('id', ParseUUIDPipe) id: string, @Query(new ZodValidationPipe(PaginationQuerySchema)) q: PaginationQueryType) {
        return this.consultationComments.list(id, q.page, q.limit);
    }

    @Get('consultations/:id/comment-summary')
    @ApiOperation({ summary: 'Shared AI summary of the consultation comments, and whether a new one may be generated' })
    consultationCommentSummary(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('id') userId: string, @Query('language', new ParseEnumPipe(Language, { optional: true })) language?: Language) {
        return this.consultationComments.getSummaryStatus(id, userId, language);
    }

    @Post('consultations/:id/comment-summary')
    @HttpCode(200)
    @OrgRoles(OrgRole.MEMBER)
    @Throttle({ default: { limit: 5, ttl: 60_000 } })
    @ApiOperation({ summary: 'Generate the shared AI summary of the consultation comments (refused unless the comment count changed)' })
    generateConsultationCommentSummary(@Param('id', ParseUUIDPipe) id: string, @CurrentOrg('id') orgId: string, @CurrentUser('id') userId: string, @Body() dto: AiLanguageDto) {
        return this.consultationComments.generateSummary(id, { organizationId: orgId, userId }, dto?.language);
    }

    @Get('historical/contracts')
    @ApiOperation({ summary: 'Historical contracts explorer' })
    contracts(@CurrentOrg('id') orgId: string, @Query(new ZodValidationPipe(HistoricalQuerySchema)) q: HistoricalQueryType) {
        return this.historical.contracts(orgId, q);
    }

    @Get('historical/contracts/:id')
    contract(@Param('id', ParseUUIDPipe) id: string) {
        return this.historical.contract(id);
    }

    @Get('historical/awards')
    awards(@CurrentOrg('id') orgId: string, @Query(new ZodValidationPipe(HistoricalQuerySchema)) q: HistoricalQueryType) {
        return this.historical.awards(orgId, q);
    }

    @Get('historical/awards/:id')
    award(@Param('id', ParseUUIDPipe) id: string) {
        return this.historical.award(id);
    }

    @Get('historical/payments')
    payments(@CurrentOrg('id') orgId: string, @Query(new ZodValidationPipe(HistoricalQuerySchema)) q: HistoricalQueryType) {
        return this.historical.payments(orgId, q);
    }

    @Get('historical/stats')
    @ApiOperation({ summary: 'Statistics for the current historical query' })
    historicalStats(@CurrentOrg('id') orgId: string, @Query(new ZodValidationPipe(HistoricalStatsQuerySchema)) q: HistoricalStatsQueryType) {
        return this.historical.stats(orgId, q);
    }

    @Get('analytics/overview')
    overview(@CurrentOrg('id') orgId: string, @Query(new ZodValidationPipe(AnalyticsQuerySchema)) q: AnalyticsQueryType) {
        return this.analytics.overview(orgId, q);
    }

    @Get('analytics/cpv')
    byCpv(@CurrentOrg('id') orgId: string, @Query(new ZodValidationPipe(AnalyticsQuerySchema)) q: AnalyticsQueryType) {
        return this.analytics.byCpv(orgId, q);
    }

    @Get('analytics/authorities')
    byAuthority(@CurrentOrg('id') orgId: string, @Query(new ZodValidationPipe(AnalyticsQuerySchema)) q: AnalyticsQueryType) {
        return this.analytics.byAuthority(orgId, q);
    }

    @Get('analytics/suppliers')
    bySupplier(@CurrentOrg('id') orgId: string, @Query(new ZodValidationPipe(AnalyticsQuerySchema)) q: AnalyticsQueryType) {
        return this.analytics.bySupplier(orgId, q);
    }

    @Get('analytics/trends')
    trends(@CurrentOrg('id') orgId: string, @Query(new ZodValidationPipe(AnalyticsQuerySchema)) q: AnalyticsQueryType) {
        return this.analytics.trends(orgId, q);
    }

    @Get('analytics/network/flow')
    @ApiOperation({ summary: 'Money flow: buyer types → CPV divisions → suppliers, with relationship signals per flow' })
    networkFlow(@CurrentOrg('id') orgId: string, @Query(new ZodValidationPipe(NetworkQuerySchema)) q: NetworkQueryType) {
        return this.network.flow(orgId, q);
    }

    @Get('analytics/network/relationships')
    @ApiOperation({ summary: 'One buyer or supplier with its counterparties (optionally expanded one level)' })
    networkRelationships(@CurrentOrg('id') orgId: string, @Query(new ZodValidationPipe(NetworkEgoQuerySchema)) q: NetworkEgoQueryType) {
        return this.network.ego(orgId, q);
    }

    @Get('analytics/network/ecosystems')
    @ApiOperation({ summary: 'Top buyers and suppliers grouped into ecosystems that mostly trade with each other' })
    networkEcosystems(@CurrentOrg('id') orgId: string, @Query(new ZodValidationPipe(NetworkQuerySchema)) q: NetworkQueryType) {
        return this.network.ecosystems(orgId, q);
    }

    @Get('analytics/network/insights')
    @ApiOperation({ summary: 'Network summary, open buyers and concentrated buyer–supplier relationships' })
    networkInsights(@CurrentOrg('id') orgId: string, @Query(new ZodValidationPipe(NetworkQuerySchema)) q: NetworkQueryType) {
        return this.network.insights(orgId, q);
    }

    @Get('analytics/network/node')
    @ApiOperation({ summary: 'Signals and top partners of one buyer or supplier in the network scope' })
    networkNode(@CurrentOrg('id') orgId: string, @Query(new ZodValidationPipe(NetworkNodeQuerySchema)) q: NetworkNodeQueryType) {
        return this.network.node(orgId, q);
    }

    @Get('competitors')
    @ApiOperation({ summary: 'Top suppliers winning similar competitions' })
    topCompetitors(@CurrentOrg('id') orgId: string, @Query(new ZodValidationPipe(CompetitorQuerySchema)) q: CompetitorQueryType) {
        return this.competitors.topSuppliers(orgId, q);
    }

    @Get('suppliers/:id')
    supplier(@Param('id', ParseUUIDPipe) id: string) {
        return this.competitors.supplierProfile(id);
    }

    @Get('authorities/:id')
    authority(@Param('id', ParseUUIDPipe) id: string) {
        return this.competitors.authorityProfile(id);
    }
}

/** Reference data needs authentication but no organization context. */
@ApiTags('Reference data')
@ApiBearerAuth()
@Controller('reference')
@UseGuards(JwtGuard)
export class ReferenceController {
    constructor(private readonly reference: ReferenceService) {}

    @Get('cpv/search')
    @ApiOperation({ summary: 'Search CPV by code prefix or description (EL/EN)' })
    searchCpv(@Query(new ZodValidationPipe(CpvSearchQuerySchema)) q: { q?: string; limit: number }) {
        return this.reference.searchCpv(q.q, q.limit);
    }

    @Get('cpv/tree')
    @ApiOperation({ summary: 'CPV children of a parent (roots when omitted)' })
    cpvTree(@Query('parent') parent?: string) {
        return this.reference.cpvChildren(parent || null);
    }

    @Get('cpv/lookup')
    lookup(@Query('codes') codes?: string) {
        return this.reference.lookupCpvs((codes ?? '').split(',').map((c) => c.trim()).filter(Boolean));
    }

    @Get('cpv/:code')
    cpv(@Param('code') code: string) {
        return this.reference.cpv(code);
    }

    @Get('regions')
    regions(@Query('country') country?: string) {
        return this.reference.regions(country);
    }

    @Get('authority-types')
    authorityTypes() {
        return this.reference.authorityTypes();
    }

    @Get('authorities')
    authorities(@Query(new ZodValidationPipe(LookupQuerySchema)) q: { q?: string; limit?: number }) {
        return this.reference.searchAuthorities(q.q, q.limit);
    }

    @Get('suppliers')
    suppliers(@Query(new ZodValidationPipe(LookupQuerySchema)) q: { q?: string; limit?: number }) {
        return this.reference.searchSuppliers(q.q, q.limit);
    }

    @Get('suppliers/stats')
    @ApiOperation({ summary: 'Contract/award totals per supplier' })
    supplierStats() {
        return this.reference.supplierStats();
    }

    @Get('sources')
    @ApiOperation({ summary: 'Procurement sources and their health' })
    sources() {
        return this.reference.sources();
    }

    @Get('technical-specifications')
    @ApiOperation({ summary: 'Technical specifications repository lookup (may be unavailable)' })
    techSpecs(@Query('cpv') cpv?: string) {
        return this.reference.techSpecifications(cpv);
    }
}
