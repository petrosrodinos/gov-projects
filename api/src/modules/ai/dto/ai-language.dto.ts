import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { Language } from 'generated/prisma';

/** Body field shared by every AI generation endpoint: the language to write the output in (defaults to the user's preference). */
export class AiLanguageDto {
    @ApiProperty({ required: false, enum: Language, description: "Output language; defaults to the user's preferred language" })
    @IsOptional()
    @IsEnum(Language)
    language?: Language;
}
