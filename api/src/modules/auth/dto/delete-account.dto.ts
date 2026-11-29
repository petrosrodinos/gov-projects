import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class DeleteAccountDto {
    @ApiProperty({ description: 'Current password, required to confirm deletion' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(128)
    password: string;
}
