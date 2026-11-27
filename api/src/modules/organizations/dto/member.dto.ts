import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsString, MinLength } from 'class-validator';
import { OrgRole } from 'generated/prisma';

export class UpdateMemberRoleDto {
    @ApiProperty({ enum: OrgRole })
    @IsEnum(OrgRole)
    role: OrgRole;
}

export class CreateInvitationDto {
    @ApiProperty({ example: 'colleague@company.gr' })
    @IsEmail()
    email: string;

    @ApiProperty({ enum: OrgRole, default: OrgRole.MEMBER })
    @IsEnum(OrgRole)
    role: OrgRole;
}

export class AcceptInvitationDto {
    @ApiProperty()
    @IsString()
    @MinLength(20)
    token: string;
}
