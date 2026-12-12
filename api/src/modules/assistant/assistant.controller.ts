import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Type } from 'class-transformer';
import { IsOptional, IsString, IsUUID, Length, ValidateNested } from 'class-validator';
import { JwtGuard } from '@/shared/guards/jwt.guard';
import { OrgGuard } from '@/shared/guards/org.guard';
import { CurrentOrg } from '@/shared/decorators/current-org.decorator';
import { CurrentUser } from '@/shared/decorators/current-user.decorator';
import { AiLanguageDto } from '@/modules/ai/dto/ai-language.dto';
import { AssistantService } from './assistant.service';

class AssistantContextDto {
    @ApiProperty({ required: false })
    @IsOptional()
    @IsUUID()
    project_id?: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsUUID()
    opportunity_id?: string;
}

class CreateConversationDto {
    @ApiProperty({ required: false, type: AssistantContextDto })
    @IsOptional()
    @ValidateNested()
    @Type(() => AssistantContextDto)
    context?: AssistantContextDto;
}

class SendMessageDto extends AiLanguageDto {
    @ApiProperty({ example: 'Find me the 10 most promising opportunities' })
    @IsString()
    @Length(1, 4000)
    content: string;

    @ApiProperty({ required: false, type: AssistantContextDto })
    @IsOptional()
    @ValidateNested()
    @Type(() => AssistantContextDto)
    context?: AssistantContextDto;
}

@ApiTags('AI assistant')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Organization-Id', required: true })
@Controller('assistant/conversations')
@UseGuards(JwtGuard, OrgGuard)
export class AssistantController {
    constructor(private readonly assistant: AssistantService) {}

    @Get()
    list(@CurrentOrg('id') orgId: string, @CurrentUser('id') userId: string) {
        return this.assistant.list(orgId, userId);
    }

    @Post()
    create(@CurrentOrg('id') orgId: string, @CurrentUser('id') userId: string, @Body() dto: CreateConversationDto) {
        return this.assistant.create(orgId, userId, dto?.context);
    }

    @Get(':id')
    get(@CurrentOrg('id') orgId: string, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string) {
        return this.assistant.get(orgId, userId, id);
    }

    @Delete(':id')
    remove(@CurrentOrg('id') orgId: string, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string) {
        return this.assistant.remove(orgId, userId, id);
    }

    @Post(':id/messages')
    @Throttle({ default: { limit: 20, ttl: 60_000 } })
    @ApiOperation({ summary: 'Ask the assistant (answers are grounded in internal data with citations)' })
    send(@CurrentOrg('id') orgId: string, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: SendMessageDto) {
        return this.assistant.send(orgId, userId, id, dto.content.trim(), dto.context, dto.language);
    }
}
