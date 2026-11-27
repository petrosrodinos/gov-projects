import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtGuard } from '@/shared/guards/jwt.guard';
import { OrgGuard } from '@/shared/guards/org.guard';
import { CurrentOrg } from '@/shared/decorators/current-org.decorator';
import { CurrentUser } from '@/shared/decorators/current-user.decorator';
import type { OrgContext } from '@/shared/interfaces/org-context.interface';
import { SavedSearchesService } from './saved-searches.service';
import { CreateSavedSearchDto, UpdateSavedSearchDto } from './dto/saved-search.dto';

@ApiTags('Saved searches')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Organization-Id', required: true })
@Controller('saved-searches')
@UseGuards(JwtGuard, OrgGuard)
export class SavedSearchesController {
    constructor(private readonly searches: SavedSearchesService) {}

    @Get()
    list(@CurrentOrg('id') orgId: string, @CurrentUser('id') userId: string, @Query('project_id') projectId?: string) {
        return this.searches.list(orgId, userId, projectId);
    }

    @Post()
    create(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Body() dto: CreateSavedSearchDto) {
        return this.searches.create(org, userId, dto);
    }

    @Patch(':id')
    update(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateSavedSearchDto) {
        return this.searches.update(org, userId, id, dto);
    }

    @Delete(':id')
    remove(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string) {
        return this.searches.remove(org, userId, id);
    }

    @Post(':id/run')
    @HttpCode(200)
    @ApiOperation({ summary: 'Run a saved search' })
    run(@CurrentOrg('id') orgId: string, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Query('page') page?: string, @Query('limit') limit?: string) {
        return this.searches.run(orgId, userId, id, Math.max(1, Number(page) || 1), Math.min(100, Math.max(1, Number(limit) || 25)));
    }
}
