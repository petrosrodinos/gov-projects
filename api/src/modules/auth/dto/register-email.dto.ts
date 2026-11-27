import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RegisterEmailDto {
    @ApiProperty({ description: 'User email address', example: 'user@example.com', format: 'email' })
    @IsEmail()
    email: string;

    @ApiProperty({ description: 'User password (minimum 8 characters)', example: 'Str0ngPassw0rd', minLength: 8 })
    @IsString()
    @MinLength(8)
    @MaxLength(128)
    password: string;

    @ApiProperty({ description: 'Full name', example: 'Maria Papadopoulou', required: false })
    @IsOptional()
    @IsString()
    @MaxLength(120)
    full_name?: string;

    @ApiProperty({ description: 'Optional organization invitation token to accept on sign-up', required: false })
    @IsOptional()
    @IsString()
    invitation_token?: string;
}
