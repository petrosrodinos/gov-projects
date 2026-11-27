import { ApiProperty, PartialType } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsOptional, IsString, IsUUID, Length, MaxLength, ValidateIf } from 'class-validator';
import { z } from 'zod';
import { CommentKind, TaskPriority, TaskStatus } from 'generated/prisma';
import { booleanString, csv, paginationFields } from '@/shared/utils/pagination/pagination.utils';

export class CreateCommentDto {
    @ApiProperty({ example: 'Can @maria check the ISO requirement?' })
    @IsString()
    @Length(1, 5000)
    body: string;

    @ApiProperty({ enum: CommentKind, required: false, default: CommentKind.COMMENT })
    @IsOptional()
    @IsEnum(CommentKind)
    kind?: CommentKind;

    @ApiProperty({ required: false, type: [String], description: 'User ids mentioned in the comment' })
    @IsOptional()
    @IsUUID('all', { each: true })
    mentions?: string[];
}

export class CreateTaskDto {
    @ApiProperty({ example: 'Review technical specifications' })
    @IsString()
    @Length(1, 300)
    title: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString()
    @MaxLength(5000)
    description?: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsUUID()
    opportunity_id?: string;

    @ApiProperty({ required: false, nullable: true })
    @IsOptional()
    @ValidateIf((_, v) => v !== null)
    @IsUUID()
    owner_id?: string | null;

    @ApiProperty({ required: false, nullable: true, example: '2026-12-12' })
    @IsOptional()
    @ValidateIf((_, v) => v !== null)
    @IsDateString()
    due_date?: string | null;

    @ApiProperty({ enum: TaskPriority, required: false })
    @IsOptional()
    @IsEnum(TaskPriority)
    priority?: TaskPriority;

    @ApiProperty({ enum: TaskStatus, required: false })
    @IsOptional()
    @IsEnum(TaskStatus)
    status?: TaskStatus;
}

export class UpdateTaskDto extends PartialType(CreateTaskDto) {}

export const TaskQuerySchema = z.object({
    ...paginationFields,
    status: csv().pipe(z.array(z.nativeEnum(TaskStatus)).optional()),
    opportunity_id: z.string().uuid().optional(),
    owner_id: z.string().uuid().optional(),
    mine: booleanString(),
    overdue: booleanString(),
    order_by: z.enum(['due_date', 'created_at', 'priority']).optional().default('due_date'),
});
export type TaskQueryType = z.infer<typeof TaskQuerySchema>;
