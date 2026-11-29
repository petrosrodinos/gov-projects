import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class UpdateConsultationTrackingDto {
    @ApiProperty({ description: 'Save (true) or remove from saved (false)' })
    @IsBoolean()
    is_saved: boolean;
}
