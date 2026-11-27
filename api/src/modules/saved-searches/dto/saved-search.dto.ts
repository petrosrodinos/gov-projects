import { ApiProperty, PartialType } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsIn, IsObject, IsOptional, IsString, IsUUID, Length, MaxLength } from 'class-validator';
import { ScheduleFrequency, SearchVisibility } from 'generated/prisma';

export const SavedSearchScopes = ['opportunities', 'consultations', 'historical'] as const;
export type SavedSearchScope = (typeof SavedSearchScopes)[number];

export class CreateSavedSearchDto {
    @ApiProperty({ example: 'IT projects under €100k in Crete' })
    @IsString()
    @Length(1, 150)
    name: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString()
    @MaxLength(1000)
    description?: string;

    @ApiProperty({ enum: SavedSearchScopes, default: 'opportunities' })
    @IsIn(SavedSearchScopes as unknown as string[])
    scope: SavedSearchScope;

    @ApiProperty({ description: 'Query parameters of the list endpoint for the scope (including optional `filter` tree)', example: { region: ['EL43'], max_budget: 100000, cpv: ['72'] } })
    @IsObject()
    query: Record<string, unknown>;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsUUID()
    project_id?: string;

    @ApiProperty({ enum: SearchVisibility, required: false })
    @IsOptional()
    @IsEnum(SearchVisibility)
    visibility?: SearchVisibility;

    @ApiProperty({ enum: ScheduleFrequency, required: false })
    @IsOptional()
    @IsEnum(ScheduleFrequency)
    schedule?: ScheduleFrequency;

    @ApiProperty({ required: false, description: 'Notify the owner when scheduled runs find new results' })
    @IsOptional()
    @IsBoolean()
    notify?: boolean;
}

export class UpdateSavedSearchDto extends PartialType(CreateSavedSearchDto) {}
