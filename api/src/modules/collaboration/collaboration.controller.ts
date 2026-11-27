import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtGuard } from '@/shared/guards/jwt.guard';
import { OrgGuard } from '@/shared/guards/org.guard';
import { CurrentOrg } from '@/shared/decorators/current-org.decorator';
import { CurrentUser } from '@/shared/decorators/current-user.decorator';
import { ZodValidationPipe } from '@/shared/pipes/zod.validation.pipe';
import type { OrgContext } from '@/shared/interfaces/org-context.interface';
import { CollaborationService } from './collaboration.service';
import { CreateCommentDto, CreateTaskDto, TaskQuerySchema, UpdateTaskDto, type TaskQueryType } from './dto/collaboration.dto';

@ApiTags('Collaboration')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Organization-Id', required: true })
@Controller()
@UseGuards(JwtGuard, OrgGuard)
export class CollaborationController {
    constructor(private readonly collaboration: CollaborationService) {}

    @Get('opportunities/:id/comments')
    comments(@CurrentOrg('id') orgId: string, @Param('id', ParseUUIDPipe) id: string) {
        return this.collaboration.listComments(orgId, id);
    }

    @Post('opportunities/:id/comments')
    @ApiOperation({ summary: 'Comment or note on an opportunity (supports mentions)' })
    addComment(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: CreateCommentDto) {
        return this.collaboration.addComment(org, userId, id, dto);
    }

    @Delete('comments/:id')
    removeComment(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string) {
        return this.collaboration.removeComment(org, userId, id);
    }

    @Get('tasks')
    tasks(@CurrentOrg('id') orgId: string, @CurrentUser('id') userId: string, @Query(new ZodValidationPipe(TaskQuerySchema)) q: TaskQueryType) {
        return this.collaboration.listTasks(orgId, userId, q);
    }

    @Post('tasks')
    createTask(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Body() dto: CreateTaskDto) {
        return this.collaboration.createTask(org, userId, dto);
    }

    @Patch('tasks/:id')
    updateTask(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTaskDto) {
        return this.collaboration.updateTask(org, userId, id, dto);
    }

    @Delete('tasks/:id')
    removeTask(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string) {
        return this.collaboration.removeTask(org, userId, id);
    }
}
