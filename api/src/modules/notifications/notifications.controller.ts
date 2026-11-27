import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtGuard } from '@/shared/guards/jwt.guard';
import { OrgGuard } from '@/shared/guards/org.guard';
import { CurrentOrg } from '@/shared/decorators/current-org.decorator';
import { CurrentUser } from '@/shared/decorators/current-user.decorator';
import { ZodValidationPipe } from '@/shared/pipes/zod.validation.pipe';
import { NotificationsService } from './notifications.service';
import { NotificationRulesService } from './notification-rules.service';
import { NotificationQuerySchema, type NotificationQueryType } from './dto/notification-query.schema';
import { CreateNotificationRuleDto, UpdateNotificationRuleDto } from './dto/notification-rule.dto';

@ApiTags('Notifications')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Organization-Id', required: true })
@Controller()
@UseGuards(JwtGuard, OrgGuard)
export class NotificationsController {
    constructor(
        private readonly notifications: NotificationsService,
        private readonly rules: NotificationRulesService,
    ) {}

    @Get('notifications')
    @ApiOperation({ summary: 'Notification history (grouped)' })
    list(@CurrentOrg('id') orgId: string, @CurrentUser('id') userId: string, @Query(new ZodValidationPipe(NotificationQuerySchema)) query: NotificationQueryType) {
        return this.notifications.list(orgId, userId, query);
    }

    @Get('notifications/unread-count')
    unreadCount(@CurrentOrg('id') orgId: string, @CurrentUser('id') userId: string) {
        return this.notifications.unreadCount(orgId, userId);
    }

    @Post('notifications/read-all')
    @HttpCode(200)
    readAll(@CurrentOrg('id') orgId: string, @CurrentUser('id') userId: string) {
        return this.notifications.markAllRead(orgId, userId);
    }

    @Post('notifications/:id/read')
    @HttpCode(200)
    read(@CurrentOrg('id') orgId: string, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string) {
        return this.notifications.markRead(orgId, userId, id);
    }

    @Get('notification-rules')
    @ApiOperation({ summary: 'My notification rules / preferences' })
    listRules(@CurrentOrg('id') orgId: string, @CurrentUser('id') userId: string, @Query('project_id') projectId?: string) {
        return this.rules.list(orgId, userId, projectId);
    }

    @Post('notification-rules')
    createRule(@CurrentOrg('id') orgId: string, @CurrentUser('id') userId: string, @Body() dto: CreateNotificationRuleDto) {
        return this.rules.create(orgId, userId, dto);
    }

    @Patch('notification-rules/:id')
    updateRule(@CurrentOrg('id') orgId: string, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateNotificationRuleDto) {
        return this.rules.update(orgId, userId, id, dto);
    }

    @Delete('notification-rules/:id')
    removeRule(@CurrentOrg('id') orgId: string, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string) {
        return this.rules.remove(orgId, userId, id);
    }
}
