import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsEnum, IsIn, IsNumber, IsOptional, IsString, IsUUID, Length, MaxLength, Min, ValidateIf, ValidateNested } from 'class-validator';
import { z } from 'zod';
import { ProposalStatus } from 'generated/prisma';
import { paginationFields } from '@/shared/utils/pagination/pagination.utils';
import { ProposalSectionKeys } from '@/modules/ai/schemas/ai-output.schemas';
import { AiLanguageDto } from '@/modules/ai/dto/ai-language.dto';

export class CreateProposalDto extends AiLanguageDto {
    @ApiProperty()
    @IsUUID()
    opportunity_id: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsUUID()
    project_id?: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString()
    @Length(1, 200)
    title?: string;

    @ApiProperty({ default: true, description: 'Generate an AI draft (otherwise an empty outline)' })
    @IsBoolean()
    generate: boolean;
}

export class ProposalSectionDto {
    @ApiProperty({ enum: ProposalSectionKeys })
    @IsIn(ProposalSectionKeys as unknown as string[])
    key: string;

    @ApiProperty()
    @IsString()
    @Length(1, 200)
    title: string;

    @ApiProperty()
    @IsString()
    @MaxLength(60_000)
    content: string;

    @ApiProperty({ description: 'True while the content is an unedited AI draft' })
    @IsBoolean()
    generated_by_ai: boolean;

    @ApiProperty({ description: 'Marked approved by a team member' })
    @IsBoolean()
    approved: boolean;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString()
    model?: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString()
    generated_at?: string;
}

export class SaveProposalVersionDto {
    @ApiProperty({ type: [ProposalSectionDto] })
    @IsArray()
    @ArrayMaxSize(20)
    @ValidateNested({ each: true })
    @Type(() => ProposalSectionDto)
    sections: ProposalSectionDto[];

    @ApiProperty({ required: false, nullable: true })
    @IsOptional()
    @ValidateIf((_, v) => v !== null)
    @IsNumber()
    @Min(0)
    price?: number | null;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString()
    @MaxLength(500)
    change_note?: string;
}

export class UpdateProposalDto {
    @ApiProperty({ required: false })
    @IsOptional()
    @IsString()
    @Length(1, 200)
    title?: string;

    @ApiProperty({ enum: ProposalStatus, required: false })
    @IsOptional()
    @IsEnum(ProposalStatus)
    status?: ProposalStatus;
}

export class RegenerateSectionDto extends AiLanguageDto {
    @ApiProperty({ required: false, example: 'Make it more concise and emphasise our ISO 27001 certification' })
    @IsOptional()
    @IsString()
    @MaxLength(2000)
    instructions?: string;
}

export const ProposalQuerySchema = z.object({
    ...paginationFields,
    status: z.nativeEnum(ProposalStatus).optional(),
    opportunity_id: z.string().uuid().optional(),
});
export type ProposalQueryType = z.infer<typeof ProposalQuerySchema>;
