import { Body, Controller, Get, HttpCode, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { JwtGuard } from '@/shared/guards/jwt.guard';
import { OrgGuard } from '@/shared/guards/org.guard';
import { CurrentOrg } from '@/shared/decorators/current-org.decorator';
import { CurrentUser } from '@/shared/decorators/current-user.decorator';
import { AiLanguageDto } from '@/modules/ai/dto/ai-language.dto';
import { SearchService } from './search.service';


class AiSearchDto extends AiLanguageDto {
    @ApiProperty({ example: 'Find active competitions in Crete under €50,000 related to software' })
    @IsString()
    @Length(3, 500)
    query: string;

    @ApiProperty({ required: false, default: 1 })
    @IsOptional()
    @IsInt()
    @Min(1)
    @Max(100)
    page?: number;
}

@ApiTags('Search')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Organization-Id', required: true })
@Controller()
@UseGuards(JwtGuard, OrgGuard)
export class SearchController {
    constructor(private readonly search: SearchService) {}

    @Get('search')
    @ApiOperation({ summary: 'Global search across opportunities, consultations, contracts, awards, authorities, suppliers, CPVs, documents and projects' })
    global(@CurrentOrg('id') orgId: string, @CurrentUser('id') userId: string, @Query('q') q = '') {
        return this.search.global(orgId, userId, q.slice(0, 200));
    }

    @Post('ai/search')
    @HttpCode(200)
    @Throttle({ default: { limit: 20, ttl: 60_000 } })
    @ApiOperation({ summary: 'Natural-language procurement search (AI → validated structured query)' })
    aiSearch(@CurrentOrg('id') orgId: string, @CurrentUser('id') userId: string, @Body() dto: AiSearchDto) {
        return this.search.aiSearch(orgId, userId, dto.query, dto.page ?? 1, dto.language);
    }
}
