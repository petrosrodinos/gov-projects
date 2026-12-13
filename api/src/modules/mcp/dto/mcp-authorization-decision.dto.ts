import { IsBoolean } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class McpAuthorizationDecisionDto {
    @ApiProperty({ description: 'true to allow the MCP client access to the account, false to deny it' })
    @IsBoolean()
    approve: boolean;
}
