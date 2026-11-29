import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtGuard } from '@/shared/guards/jwt.guard';
import { PlatformAdminGuard } from '@/shared/guards/platform-admin.guard';
import { CurrentUser } from '@/shared/decorators/current-user.decorator';
import { ZodValidationPipe } from '@/shared/pipes/zod.validation.pipe';
import type { AuthUser } from '@/shared/interfaces/org-context.interface';
import { AdminService } from './admin.service';
import {
    AdminListQuerySchema,
    BackfillSchema,
    ErrorQuerySchema,
    SyncJobQuerySchema,
    UpdateSourceSchema,
    UpdateUserSchema,
    UsageQuerySchema,
    type AdminListQueryType,
    type BackfillType,
    type ErrorQueryType,
    type SyncJobQueryType,
    type UpdateUserType,
} from './dto/admin-query.schema';

@ApiTags('Platform admin')
@ApiBearerAuth()
@Controller('admin')
@UseGuards(JwtGuard, PlatformAdminGuard)
export class AdminController {
    constructor(private readonly admin: AdminService) {}

    @Get('overview')
    @ApiOperation({ summary: 'Platform overview: tenants, data volume, sync, AI usage, health' })
    overview() {
        return this.admin.overview();
    }

    @Get('organizations')
    organizations(@Query(new ZodValidationPipe(AdminListQuerySchema)) q: AdminListQueryType) {
        return this.admin.organizations(q);
    }

    @Get('users')
    users(@Query(new ZodValidationPipe(AdminListQuerySchema)) q: AdminListQueryType) {
        return this.admin.users(q);
    }

    @Patch('users/:id')
    updateUser(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(UpdateUserSchema)) dto: UpdateUserType) {
        return this.admin.updateUser(actor.id, actor.role, id, dto);
    }

    @Get('sources')
    @ApiOperation({ summary: 'Source integrations with health, checkpoints, circuit state and discovery docs' })
    sources() {
        return this.admin.sources();
    }

    @Patch('sources/:code')
    updateSource(@CurrentUser('id') actorId: string, @Param('code') code: string, @Body(new ZodValidationPipe(UpdateSourceSchema)) dto: { enabled: boolean }) {
        return this.admin.updateSource(actorId, code, dto.enabled);
    }

    @Post('sources/:code/sync')
    @HttpCode(202)
    @ApiOperation({ summary: 'Queue a manual synchronization' })
    sync(@CurrentUser('id') actorId: string, @Param('code') code: string, @Body() body: { job_type?: string }) {
        return this.admin.triggerSync(actorId, code, body?.job_type === 'BACKFILL' ? 'BACKFILL' : 'INCREMENTAL');
    }

    @Post('sources/:code/backfill')
    @HttpCode(202)
    @ApiOperation({ summary: 'Queue a historical backfill of a source over a date window and selected datasets' })
    backfill(@CurrentUser('id') actorId: string, @Param('code') code: string, @Body(new ZodValidationPipe(BackfillSchema)) dto: BackfillType) {
        return this.admin.triggerBackfill(actorId, code, dto);
    }

    @Post('sources/:code/health')
    @HttpCode(200)
    health(@Param('code') code: string) {
        return this.admin.checkHealth(code);
    }

    @Post('sources/:code/reset-circuit')
    @HttpCode(200)
    resetCircuit(@Param('code') code: string) {
        return this.admin.resetCircuit(code);
    }

    @Get('sync-jobs')
    syncJobs(@Query(new ZodValidationPipe(SyncJobQuerySchema)) q: SyncJobQueryType) {
        return this.admin.syncJobs(q);
    }

    @Get('integration-errors')
    errors(@Query(new ZodValidationPipe(ErrorQuerySchema)) q: ErrorQueryType) {
        return this.admin.integrationErrors(q);
    }

    @Get('notifications')
    notifications(@Query(new ZodValidationPipe(UsageQuerySchema)) q: { days: number }) {
        return this.admin.notificationStats(q.days);
    }

    @Get('queues')
    queues() {
        return this.admin.queues();
    }

    @Post('queues/:name/retry-failed')
    @HttpCode(200)
    retry(@Param('name') name: string) {
        return this.admin.retryFailed(name);
    }

    @Get('system-health')
    systemHealth() {
        return this.admin.systemHealth();
    }
}
