import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtGuard } from '@/shared/guards/jwt.guard';
import { OrgGuard } from '@/shared/guards/org.guard';
import { CurrentOrg } from '@/shared/decorators/current-org.decorator';
import { ZodValidationPipe } from '@/shared/pipes/zod.validation.pipe';
import {
    AnalyticsQuerySchema,
    CompetitorQuerySchema,
    ConsultationQuerySchema,
    CpvSearchQuerySchema,
    HistoricalQuerySchema,
    HistoricalStatsQuerySchema,
    LookupQuerySchema,
    type AnalyticsQueryType,
    type CompetitorQueryType,
    type ConsultationQueryType,
    type HistoricalQueryType,
    type HistoricalStatsQueryType,
} from './dto/market-query.schema';
import { HistoricalService } from './services/historical.service';
import { AnalyticsService } from './services/analytics.service';
import { CompetitorsService } from './services/competitors.service';
import { ConsultationsService } from './services/consultations.service';
import { ReferenceService } from './services/reference.service';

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
    ) {}

    @Get('consultations')
    @ApiOperation({ summary: 'Preliminary market consultations' })
    listConsultations(@CurrentOrg('id') orgId: string, @Query(new ZodValidationPipe(ConsultationQuerySchema)) q: ConsultationQueryType) {
        return this.consultations.findAll(orgId, q);
    }

    @Get('consultations/:id')
    consultation(@Param('id', ParseUUIDPipe) id: string) {
        return this.consultations.findOne(id);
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
    authorities(@Query(new ZodValidationPipe(LookupQuerySchema)) q: { q?: string; limit: number }) {
        return this.reference.searchAuthorities(q.q, q.limit);
    }

    @Get('suppliers')
    suppliers(@Query(new ZodValidationPipe(LookupQuerySchema)) q: { q?: string; limit: number }) {
        return this.reference.searchSuppliers(q.q, q.limit);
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
