import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtGuard } from '@/shared/guards/jwt.guard';
import { OrgGuard } from '@/shared/guards/org.guard';
import { CurrentOrg } from '@/shared/decorators/current-org.decorator';
import { CurrentUser } from '@/shared/decorators/current-user.decorator';
import { DashboardService } from './dashboard.service';

@ApiTags('Dashboard')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Organization-Id', required: true })
@Controller('dashboard')
@UseGuards(JwtGuard, OrgGuard)
export class DashboardController {
    constructor(private readonly dashboard: DashboardService) {}

    @Get()
    @ApiOperation({ summary: 'Dashboard overview for the active organization' })
    get(@CurrentOrg('id') orgId: string, @CurrentUser('id') userId: string, @Query('project_id') projectId?: string) {
        return this.dashboard.get(orgId, userId, projectId || undefined);
    }
}
