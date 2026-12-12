import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { OrgRole } from 'generated/prisma';
import { AiLanguageDto } from '@/modules/ai/dto/ai-language.dto';
import { JwtGuard } from '@/shared/guards/jwt.guard';
import { OrgGuard } from '@/shared/guards/org.guard';
import { OrgRoles } from '@/shared/decorators/org-roles.decorator';
import { CurrentOrg } from '@/shared/decorators/current-org.decorator';
import { CurrentUser } from '@/shared/decorators/current-user.decorator';
import { ZodValidationPipe } from '@/shared/pipes/zod.validation.pipe';
import type { OrgContext } from '@/shared/interfaces/org-context.interface';
import { ProjectsService } from './projects.service';
import { SuggestProjectDto } from './dto/suggest-project.dto';
import { CreateProjectDto, ProjectFilterInputDto } from './dto/create-project.dto';
import { UpdateProjectDto, UpdateProjectFilterDto } from './dto/update-project.dto';
import { ProjectMatchesQuerySchema, ProjectQuerySchema, UpdateMatchSchema, type ProjectMatchesQueryType, type ProjectQueryType } from './dto/project-query.schema';

@ApiTags('Projects')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Organization-Id', required: true })
@Controller('projects')
@UseGuards(JwtGuard, OrgGuard)
export class ProjectsController {
    constructor(private readonly projects: ProjectsService) {}

    @Get()
    @ApiOperation({ summary: 'List projects with match statistics' })
    findAll(@CurrentOrg('id') orgId: string, @Query(new ZodValidationPipe(ProjectQuerySchema)) query: ProjectQueryType) {
        return this.projects.findAll(orgId, query);
    }

    @Post()
    @OrgRoles(OrgRole.MEMBER)
    @ApiOperation({ summary: 'Create a monitoring project (optionally with an initial filter)' })
    create(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Body() dto: CreateProjectDto) {
        return this.projects.create(org, userId, dto);
    }

    @Post('suggest')
    @OrgRoles(OrgRole.MEMBER)
    @Throttle({ default: { limit: 10, ttl: 60_000 } })
    @ApiOperation({ summary: 'AI-propose all project fields from a plain-language objective' })
    suggest(@CurrentOrg('id') orgId: string, @CurrentUser('id') userId: string, @Body() dto: SuggestProjectDto) {
        return this.projects.suggest(orgId, userId, dto.prompt, dto.current, dto.language);
    }

    @Get(':id')
    findOne(@CurrentOrg('id') orgId: string, @Param('id', ParseUUIDPipe) id: string) {
        return this.projects.findOne(orgId, id);
    }

    @Patch(':id')
    @OrgRoles(OrgRole.MEMBER)
    update(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateProjectDto) {
        return this.projects.update(org, userId, id, dto);
    }

    @Delete(':id')
    @OrgRoles(OrgRole.MEMBER)
    remove(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string) {
        return this.projects.remove(org, userId, id);
    }

    @Post(':id/filters')
    @OrgRoles(OrgRole.MEMBER)
    addFilter(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ProjectFilterInputDto) {
        return this.projects.addFilter(org, userId, id, dto);
    }

    @Patch(':id/filters/:filterId')
    @OrgRoles(OrgRole.MEMBER)
    updateFilter(
        @CurrentOrg() org: OrgContext,
        @CurrentUser('id') userId: string,
        @Param('id', ParseUUIDPipe) id: string,
        @Param('filterId', ParseUUIDPipe) filterId: string,
        @Body() dto: UpdateProjectFilterDto,
    ) {
        return this.projects.updateFilter(org, userId, id, filterId, dto);
    }

    @Delete(':id/filters/:filterId')
    @OrgRoles(OrgRole.MEMBER)
    removeFilter(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Param('filterId', ParseUUIDPipe) filterId: string) {
        return this.projects.removeFilter(org, userId, id, filterId);
    }

    @Post(':id/rematch')
    @HttpCode(202)
    @OrgRoles(OrgRole.MEMBER)
    @ApiOperation({ summary: 'Re-run matching for this project (background job)' })
    rematch(@CurrentOrg('id') orgId: string, @Param('id', ParseUUIDPipe) id: string) {
        return this.projects.rematch(orgId, id);
    }

    @Get(':id/matches')
    @ApiOperation({ summary: 'Opportunities matched to this project, ranked' })
    matches(@CurrentOrg('id') orgId: string, @Param('id', ParseUUIDPipe) id: string, @Query(new ZodValidationPipe(ProjectMatchesQuerySchema)) query: ProjectMatchesQueryType) {
        return this.projects.matches(orgId, id, query);
    }

    @Patch(':id/matches/:matchId')
    @OrgRoles(OrgRole.MEMBER)
    updateMatch(@CurrentOrg('id') orgId: string, @Param('id', ParseUUIDPipe) id: string, @Param('matchId', ParseUUIDPipe) matchId: string, @Body(new ZodValidationPipe(UpdateMatchSchema)) body: { status: any }) {
        return this.projects.updateMatch(orgId, id, matchId, body.status);
    }

    @Post(':id/matches/:matchId/explain')
    @OrgRoles(OrgRole.MEMBER)
    @ApiOperation({ summary: 'Generate / refresh the AI match explanation' })
    explain(@CurrentOrg('id') orgId: string, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Param('matchId', ParseUUIDPipe) matchId: string, @Body() dto: AiLanguageDto) {
        return this.projects.explainMatch(orgId, id, matchId, userId, dto?.language);
    }
}
