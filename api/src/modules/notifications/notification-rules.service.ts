import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { NotificationChannel, NotificationType } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { CreateNotificationRuleDto, UpdateNotificationRuleDto } from './dto/notification-rule.dto';

export const DEFAULT_PROJECT_EVENTS: NotificationType[] = [
    NotificationType.NEW_MATCH,
    NotificationType.HIGH_SCORE_MATCH,
    NotificationType.DEADLINE_APPROACHING,
    NotificationType.NEW_CONSULTATION,
    NotificationType.STATUS_CHANGED,
];

/** Per-user notification rules, optionally scoped to a project. */
@Injectable()
export class NotificationRulesService {
    constructor(private readonly prisma: PrismaService) {}

    list(orgId: string, userId: string, projectId?: string) {
        return this.prisma.notificationRule.findMany({
            where: { organization_id: orgId, user_id: userId, ...(projectId && { project_id: projectId }) },
            include: { project: { select: { id: true, name: true } } },
            orderBy: { created_at: 'asc' },
        });
    }

    async create(orgId: string, userId: string, dto: CreateNotificationRuleDto) {
        if (dto.project_id) await this.assertProject(orgId, dto.project_id);
        return this.prisma.notificationRule.create({ data: { ...dto, organization_id: orgId, user_id: userId } });
    }

    async update(orgId: string, userId: string, id: string, dto: UpdateNotificationRuleDto) {
        await this.get(orgId, userId, id);
        if (dto.project_id) await this.assertProject(orgId, dto.project_id);
        return this.prisma.notificationRule.update({ where: { id }, data: dto });
    }

    async remove(orgId: string, userId: string, id: string) {
        await this.get(orgId, userId, id);
        await this.prisma.notificationRule.delete({ where: { id } });
        return { success: true };
    }

    /** Creates or replaces the creator's default rule for a project. */
    async upsertProjectDefault(orgId: string, userId: string, projectId: string, settings: { enabled: boolean; channels?: NotificationChannel[]; min_score?: number; deadline_within_days?: number; min_budget?: number }) {
        const existing = await this.prisma.notificationRule.findFirst({ where: { organization_id: orgId, user_id: userId, project_id: projectId, name: 'Project alerts' } });
        const data = {
            enabled: settings.enabled,
            channels: settings.channels?.length ? settings.channels : [NotificationChannel.IN_APP],
            min_score: settings.min_score ?? 60,
            deadline_within_days: settings.deadline_within_days ?? 14,
            min_budget: settings.min_budget ?? null,
            events: settings.min_budget ? [...DEFAULT_PROJECT_EVENTS, NotificationType.BUDGET_MATCH] : DEFAULT_PROJECT_EVENTS,
        };
        return existing
            ? this.prisma.notificationRule.update({ where: { id: existing.id }, data })
            : this.prisma.notificationRule.create({ data: { ...data, name: 'Project alerts', organization_id: orgId, user_id: userId, project_id: projectId } });
    }

    private async get(orgId: string, userId: string, id: string) {
        const rule = await this.prisma.notificationRule.findFirst({ where: { id, organization_id: orgId, user_id: userId } });
        if (!rule) throw new NotFoundException('Notification rule not found');
        return rule;
    }

    private async assertProject(orgId: string, projectId: string) {
        const project = await this.prisma.project.findFirst({ where: { id: projectId, organization_id: orgId }, select: { id: true } });
        if (!project) throw new BadRequestException('Project not found in this organization');
    }
}
