import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { AiLanguageDto } from '@/modules/ai/dto/ai-language.dto';

export class SuggestOfferDto extends AiLanguageDto {
    @ApiProperty({ example: 'Acme Engineering S.A.' })
    @IsString()
    @Length(2, 120)
    name: string;

    @ApiProperty({ description: 'What the company does' })
    @IsString()
    @Length(10, 4000)
    description: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString()
    @MaxLength(200)
    website?: string;
}
