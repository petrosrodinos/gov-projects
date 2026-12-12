import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsObject, IsOptional, IsString, Length } from 'class-validator';
import { AiLanguageDto } from '@/modules/ai/dto/ai-language.dto';

export class SuggestProjectDto extends AiLanguageDto {
    @ApiProperty({ example: 'Win 3 municipal software contracts in Crete this year' })
    @IsString()
    @Length(10, 2000)
    prompt: string;

    @ApiPropertyOptional({ description: 'What the user has already entered in the form. The AI only proposes additions to it; the client never overwrites it.' })
    @IsOptional()
    @IsObject()
    current?: Record<string, unknown>;
}
