import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsOptional, IsString, IsUUID, MaxLength, ValidateIf } from 'class-validator';
import { BidDecision, WorkflowStatus } from 'generated/prisma';

export class UpdateTrackingDto {
    @ApiProperty({ enum: WorkflowStatus, required: false })
    @IsOptional()
    @IsEnum(WorkflowStatus)
    workflow_status?: WorkflowStatus;

    @ApiProperty({ required: false, nullable: true, description: 'User id to assign, or null to unassign' })
    @IsOptional()
    @ValidateIf((_, v) => v !== null)
    @IsUUID()
    assignee_id?: string | null;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsBoolean()
    is_saved?: boolean;
}

export class BidDecisionDto {
    @ApiProperty({ enum: BidDecision })
    @IsEnum(BidDecision)
    decision: BidDecision;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString()
    @MaxLength(2000)
    note?: string;
}
