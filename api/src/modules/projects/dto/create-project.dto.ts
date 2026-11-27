import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsEnum, IsInt, IsNumber, IsObject, IsOptional, IsString, Length, Matches, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { NotificationChannel, ProcurementStage, ProjectStatus } from 'generated/prisma';

export class ProjectFilterInputDto {
    @ApiProperty({ example: 'Main criteria' })
    @IsString()
    @Length(1, 120)
    name: string;

    @ApiProperty({ description: 'AND/OR filter tree: { op, conditions: [{ field, operator, value } | group] }', example: { op: 'AND', conditions: [{ field: 'cpv_tree', operator: 'in', value: ['72000000-5'] }] } })
    @IsObject()
    definition: Record<string, unknown>;

    @ApiProperty({ required: false, example: 'Opportunities related to digitizing citizen services' })
    @IsOptional()
    @IsString()
    @MaxLength(2000)
    semantic_criteria?: string;

    @ApiProperty({ required: false, default: true })
    @IsOptional()
    @IsBoolean()
    is_active?: boolean;
}

export class ProjectNotificationSettingsDto {
    @ApiProperty({ default: true })
    @IsBoolean()
    enabled: boolean;

    @ApiProperty({ enum: NotificationChannel, isArray: true, default: [NotificationChannel.IN_APP, NotificationChannel.EMAIL] })
    @IsArray()
    @IsEnum(NotificationChannel, { each: true })
    channels: NotificationChannel[];

    @ApiProperty({ required: false, example: 70 })
    @IsOptional()
    @IsInt()
    @Min(0)
    @Max(100)
    min_score?: number;

    @ApiProperty({ required: false, example: 14 })
    @IsOptional()
    @IsInt()
    @Min(1)
    @Max(90)
    deadline_within_days?: number;

    @ApiProperty({ required: false, example: 50000 })
    @IsOptional()
    @IsNumber()
    @Min(0)
    min_budget?: number;
}

export class CreateProjectDto {
    @ApiProperty({ example: 'Municipal IT Opportunities' })
    @IsString()
    @Length(2, 120)
    name: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString()
    @MaxLength(4000)
    description?: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString()
    @MaxLength(4000)
    goals?: string;

    @ApiProperty({ enum: ProcurementStage, isArray: true, required: false, default: [ProcurementStage.TENDER] })
    @IsOptional()
    @IsArray()
    @ArrayMaxSize(6)
    @IsEnum(ProcurementStage, { each: true })
    stages?: ProcurementStage[];

    @ApiProperty({ enum: ProjectStatus, required: false })
    @IsOptional()
    @IsEnum(ProjectStatus)
    status?: ProjectStatus;

    @ApiProperty({ required: false, example: '#1e3a5f' })
    @IsOptional()
    @Matches(/^#[0-9a-fA-F]{6}$/)
    color?: string;

    @ApiProperty({ required: false, type: ProjectFilterInputDto })
    @IsOptional()
    @ValidateNested()
    @Type(() => ProjectFilterInputDto)
    filter?: ProjectFilterInputDto;

    @ApiProperty({ required: false, type: ProjectNotificationSettingsDto })
    @IsOptional()
    @ValidateNested()
    @Type(() => ProjectNotificationSettingsDto)
    notifications?: ProjectNotificationSettingsDto;
}
