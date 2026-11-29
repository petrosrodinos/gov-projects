import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtGuard } from '@/shared/guards/jwt.guard';
import { PlatformAdminGuard } from '@/shared/guards/platform-admin.guard';
import { CurrentUser } from '@/shared/decorators/current-user.decorator';
import { ZodValidationPipe } from '@/shared/pipes/zod.validation.pipe';
import { BackfillService } from '@/modules/ingestion/services/backfill.service';
import { AuditActions, AuditService } from '@/modules/audit/audit.service';
import {
    BackfillDaysQuerySchema,
    BackfillListQuerySchema,
    BackfillMonthlyQuerySchema,
    CreateBackfillSchema,
    RetryFailedSchema,
    UpdateBackfillSchema,
    type BackfillDaysQueryType,
    type BackfillListQueryType,
    type BackfillMonthlyQueryType,
    type CreateBackfillType,
    type RetryFailedType,
    type UpdateBackfillType,
} from './dto/backfill.schema';

/** Manual, resumable historical backfills: configure, start, pause, resume, edit, retry and monitor. */
@ApiTags('Platform admin')
@ApiBearerAuth()
@Controller('admin/backfills')
@UseGuards(JwtGuard, PlatformAdminGuard)
export class AdminBackfillController {
    constructor(
        private readonly backfills: BackfillService,
        private readonly audit: AuditService,
    ) {}

    private log(actorId: string, id: string, event: string, metadata: Record<string, unknown> = {}) {
        this.audit.log({ action: AuditActions.SOURCE_SYNC_TRIGGERED, userId: actorId, entityType: 'backfill', entityId: id, metadata: { event, ...metadata } });
    }

    @Get()
    list(@Query(new ZodValidationPipe(BackfillListQuerySchema)) q: BackfillListQueryType) {
        return this.backfills.list(q.page, q.limit);
    }

    @Get('coverage')
    @ApiOperation({ summary: 'Stored volume, date span and checkpoint per dataset' })
    coverage() {
        return this.backfills.coverage();
    }

    @Get('coverage/monthly')
    @ApiOperation({ summary: 'Records per month for one dataset (gap detection)' })
    monthly(@Query(new ZodValidationPipe(BackfillMonthlyQuerySchema)) q: BackfillMonthlyQueryType) {
        return this.backfills.monthly(q.dataset, q.months);
    }

    @Post()
    async create(@CurrentUser('id') actorId: string, @Body(new ZodValidationPipe(CreateBackfillSchema)) dto: CreateBackfillType) {
        const { source_code, date_to, ...rest } = dto;
        const run = await this.backfills.create(actorId, source_code, { ...rest, date_to: date_to ?? new Date().toISOString().slice(0, 10) });
        this.log(actorId, run.id, 'created', { datasets: run.datasets, date_from: dto.date_from, date_to: date_to ?? null });
        return run;
    }

    @Get(':id')
    detail(@Param('id', ParseUUIDPipe) id: string) {
        return this.backfills.detail(id);
    }

    @Get(':id/days')
    days(@Param('id', ParseUUIDPipe) id: string, @Query(new ZodValidationPipe(BackfillDaysQuerySchema)) q: BackfillDaysQueryType) {
        return this.backfills.days(id, q);
    }

    @Patch(':id')
    async update(@CurrentUser('id') actorId: string, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(UpdateBackfillSchema)) dto: UpdateBackfillType) {
        const run = await this.backfills.update(id, dto);
        this.log(actorId, id, 'updated', { ...dto });
        return run;
    }

    @Post(':id/start')
    @HttpCode(202)
    async start(@CurrentUser('id') actorId: string, @Param('id', ParseUUIDPipe) id: string) {
        const run = await this.backfills.start(id);
        this.log(actorId, id, 'started');
        return run;
    }

    @Post(':id/pause')
    @HttpCode(200)
    async pause(@CurrentUser('id') actorId: string, @Param('id', ParseUUIDPipe) id: string) {
        const run = await this.backfills.pause(id);
        this.log(actorId, id, 'paused');
        return run;
    }

    @Post(':id/cancel')
    @HttpCode(200)
    async cancel(@CurrentUser('id') actorId: string, @Param('id', ParseUUIDPipe) id: string) {
        const run = await this.backfills.cancel(id);
        this.log(actorId, id, 'cancelled');
        return run;
    }

    @Post(':id/retry-failed')
    @HttpCode(200)
    async retryFailed(@CurrentUser('id') actorId: string, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(RetryFailedSchema)) dto: RetryFailedType) {
        const run = await this.backfills.retryFailed(id, dto.dataset);
        this.log(actorId, id, 'retry_failed', { dataset: dto.dataset ?? 'all' });
        return run;
    }

    @Delete(':id')
    async remove(@CurrentUser('id') actorId: string, @Param('id', ParseUUIDPipe) id: string) {
        const result = await this.backfills.remove(id);
        this.log(actorId, id, 'deleted');
        return result;
    }
}
