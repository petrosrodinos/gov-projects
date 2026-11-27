import { ApiProperty, PartialType } from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsBoolean, IsEnum, IsInt, IsNumber, IsOptional, IsString, IsUUID, Length, Max, Min } from 'class-validator';
import { NotificationChannel, NotificationType } from 'generated/prisma';

export class CreateNotificationRuleDto {
    @ApiProperty({ example: 'High-value IT tenders' })
    @IsString()
    @Length(1, 120)
    name: string;

    @ApiProperty({ required: false, description: 'Project scope; omit for organization-wide rules' })
    @IsOptional()
    @IsUUID()
    project_id?: string;

    @ApiProperty({ enum: NotificationType, isArray: true })
    @IsArray()
    @ArrayMinSize(1)
    @IsEnum(NotificationType, { each: true })
    events: NotificationType[];

    @ApiProperty({ required: false, example: 80 })
    @IsOptional()
    @IsInt()
    @Min(0)
    @Max(100)
    min_score?: number;

    @ApiProperty({ required: false, example: 50000 })
    @IsOptional()
    @IsNumber()
    @Min(0)
    min_budget?: number;

    @ApiProperty({ required: false, example: 14 })
    @IsOptional()
    @IsInt()
    @Min(1)
    @Max(90)
    deadline_within_days?: number;

    @ApiProperty({ enum: NotificationChannel, isArray: true })
    @IsArray()
    @ArrayMinSize(1)
    @IsEnum(NotificationChannel, { each: true })
    channels: NotificationChannel[];

    @ApiProperty({ required: false, default: true })
    @IsOptional()
    @IsBoolean()
    enabled?: boolean;
}

export class UpdateNotificationRuleDto extends PartialType(CreateNotificationRuleDto) {}
