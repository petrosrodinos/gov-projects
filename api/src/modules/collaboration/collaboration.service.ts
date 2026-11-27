import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { NotificationType, OrgRole, Prisma, TaskStatus } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { OrgContext, hasOrgRole } from '@/shared/interfaces/org-context.interface';
import { paginate, skipTake } from '@/shared/utils/pagination/pagination.utils';
import { NotificationsService } from '@/modules/notifications/notifications.service';
import { OrganizationsService } from '@/modules/organizations/services/organizations.service';
import { CreateCommentDto, CreateTaskDto, TaskQueryType, UpdateTaskDto } from './dto/collaboration.dto';

const USER_SELECT = { id: true, full_name: true, email: true } as const;

/** Team collaboration on opportunities: comments/notes with mentions and internal tasks. */
@Injectable()
export class CollaborationService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly notifications: NotificationsService,
        private readonly organizations: OrganizationsService,
    ) {}

    listComments(orgId: string, opportunityId: string) {
        return this.prisma.comment.findMany({ where: { organization_id: orgId, opportunity_id: opportunityId }, orderBy: { created_at: 'asc' }, include: { author: { select: USER_SELECT } } });
    }

    async addComment(org: OrgContext, userId: string, opportunityId: string, dto: CreateCommentDto) {
        this.assertMember(org);
        const opp = await this.prisma.opportunity.findUnique({ where: { id: opportunityId }, select: { id: true, title: true } });
        if (!opp) throw new NotFoundException('Opportunity not found');

        const memberIds = new Set((await this.prisma.membership.findMany({ where: { organization_id: org.id }, select: { user_id: true } })).map((m) => m.user_id));
        const mentions = Array.from(new Set(dto.mentions ?? [])).filter((id) => memberIds.has(id) && id !== userId);
        const comment = await this.prisma.comment.create({
            data: { organization_id: org.id, opportunity_id: opportunityId, author_id: userId, body: dto.body.trim(), kind: dto.kind, mentions },
            include: { author: { select: USER_SELECT } },
        });
        for (const mentioned of mentions) {
            await this.notifications.notifyUser({
                organizationId: org.id,
                userId: mentioned,
                type: NotificationType.MENTION,
                title: `${comment.author.full_name ?? comment.author.email} mentioned you`,
                body: `${opp.title}: ${dto.body.slice(0, 200)}`,
                opportunityId,
                email: true,
            });
        }
        return comment;
    }

    async removeComment(org: OrgContext, userId: string, commentId: string) {
        const comment = await this.prisma.comment.findFirst({ where: { id: commentId, organization_id: org.id } });
        if (!comment) throw new NotFoundException('Comment not found');
        if (comment.author_id !== userId && !hasOrgRole(org.role, OrgRole.ADMIN)) throw new ForbiddenException('You can only delete your own comments');
        await this.prisma.comment.delete({ where: { id: commentId } });
        return { success: true };
    }

    async listTasks(orgId: string, userId: string, q: TaskQueryType) {
        const where: Prisma.TaskWhereInput = {
            organization_id: orgId,
            ...(q.status?.length && { status: { in: q.status } }),
            ...(q.opportunity_id && { opportunity_id: q.opportunity_id }),
            ...(q.owner_id && { owner_id: q.owner_id }),
            ...(q.mine && { owner_id: userId }),
            ...(q.overdue && { due_date: { lt: new Date() }, status: { in: [TaskStatus.TODO, TaskStatus.IN_PROGRESS] } }),
        };
        const orderBy: Prisma.TaskOrderByWithRelationInput[] =
            q.order_by === 'priority' ? [{ priority: 'desc' }, { due_date: { sort: 'asc', nulls: 'last' } }] : q.order_by === 'created_at' ? [{ created_at: 'desc' }] : [{ due_date: { sort: 'asc', nulls: 'last' } }, { created_at: 'desc' }];
        const [items, total] = await Promise.all([
            this.prisma.task.findMany({
                where,
                orderBy,
                ...skipTake(q.page, q.limit),
                include: { owner: { select: USER_SELECT }, created_by: { select: USER_SELECT }, opportunity: { select: { id: true, title: true, status: true, submission_deadline: true } } },
            }),
            this.prisma.task.count({ where }),
        ]);
        return paginate(items, total, q.page, q.limit);
    }

    async createTask(org: OrgContext, userId: string, dto: CreateTaskDto) {
        this.assertMember(org);
        if (dto.owner_id) await this.organizations.assertMember(org.id, dto.owner_id);
        if (dto.opportunity_id) await this.assertOpportunity(dto.opportunity_id);
        const task = await this.prisma.task.create({
            data: {
                organization_id: org.id,
                created_by_id: userId,
                title: dto.title.trim(),
                description: dto.description,
                opportunity_id: dto.opportunity_id,
                owner_id: dto.owner_id ?? null,
                due_date: dto.due_date ? new Date(dto.due_date) : null,
                priority: dto.priority,
                status: dto.status,
            },
            include: { owner: { select: USER_SELECT }, opportunity: { select: { id: true, title: true } } },
        });
        if (task.owner_id && task.owner_id !== userId) await this.notifyTaskOwner(org.id, task);
        return task;
    }

    async updateTask(org: OrgContext, userId: string, taskId: string, dto: UpdateTaskDto) {
        this.assertMember(org);
        const current = await this.prisma.task.findFirst({ where: { id: taskId, organization_id: org.id } });
        if (!current) throw new NotFoundException('Task not found');
        if (dto.owner_id) await this.organizations.assertMember(org.id, dto.owner_id);
        if (dto.opportunity_id) await this.assertOpportunity(dto.opportunity_id);

        const task = await this.prisma.task.update({
            where: { id: taskId },
            data: {
                title: dto.title?.trim(),
                description: dto.description,
                opportunity_id: dto.opportunity_id,
                owner_id: dto.owner_id,
                due_date: dto.due_date === undefined ? undefined : dto.due_date ? new Date(dto.due_date) : null,
                priority: dto.priority,
                status: dto.status,
                ...(dto.status && { completed_at: dto.status === TaskStatus.DONE ? new Date() : null }),
            },
            include: { owner: { select: USER_SELECT }, opportunity: { select: { id: true, title: true } } },
        });
        if (dto.owner_id && dto.owner_id !== current.owner_id && dto.owner_id !== userId) await this.notifyTaskOwner(org.id, task);
        return task;
    }

    async removeTask(org: OrgContext, userId: string, taskId: string) {
        const task = await this.prisma.task.findFirst({ where: { id: taskId, organization_id: org.id } });
        if (!task) throw new NotFoundException('Task not found');
        if (task.created_by_id !== userId && !hasOrgRole(org.role, OrgRole.ADMIN)) throw new ForbiddenException('Only the creator or an admin can delete this task');
        await this.prisma.task.delete({ where: { id: taskId } });
        return { success: true };
    }

    private async notifyTaskOwner(orgId: string, task: { id: string; title: string; owner_id: string | null; opportunity_id: string | null; due_date: Date | null }) {
        await this.notifications.notifyUser({
            organizationId: orgId,
            userId: task.owner_id!,
            type: NotificationType.TASK_ASSIGNED,
            title: 'A task was assigned to you',
            body: `${task.title}${task.due_date ? ` · due ${task.due_date.toISOString().slice(0, 10)}` : ''}`,
            opportunityId: task.opportunity_id ?? undefined,
            data: { task_id: task.id },
            email: true,
        });
    }

    private assertMember(org: OrgContext) {
        if (!hasOrgRole(org.role, OrgRole.MEMBER)) throw new ForbiddenException('Viewers have read-only access');
    }

    private async assertOpportunity(id: string) {
        const exists = await this.prisma.opportunity.findUnique({ where: { id }, select: { id: true } });
        if (!exists) throw new NotFoundException('Opportunity not found');
    }
}
