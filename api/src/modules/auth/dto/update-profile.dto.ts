import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Language } from 'generated/prisma';

export class UpdateProfileDto {
    @ApiProperty({ required: false, example: 'Maria Papadopoulou' })
    @IsOptional()
    @IsString()
    @MaxLength(120)
    full_name?: string;

    @ApiProperty({ required: false, enum: Language, description: 'Preferred UI language and default language for AI generations' })
    @IsOptional()
    @IsEnum(Language)
    language?: Language;

    @ApiProperty({ required: false, description: 'Required when changing password' })
    @IsOptional()
    @IsString()
    current_password?: string;

    @ApiProperty({ required: false, minLength: 8 })
    @IsOptional()
    @IsString()
    @MinLength(8)
    @MaxLength(128)
    new_password?: string;
}
