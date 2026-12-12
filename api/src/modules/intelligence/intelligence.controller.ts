import { BadRequestException, Body, Controller, Get, HttpCode, Param, ParseEnumPipe, ParseUUIDPipe, Patch, Post, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { IsBoolean, IsNumber, IsOptional, IsString, IsUUID, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { AnalysisKind, OrgRole } from 'generated/prisma';
import { JwtGuard } from '@/shared/guards/jwt.guard';
import { OrgGuard } from '@/shared/guards/org.guard';
import { OrgRoles } from '@/shared/decorators/org-roles.decorator';
import { CurrentOrg } from '@/shared/decorators/current-org.decorator';
import { CurrentUser } from '@/shared/decorators/current-user.decorator';
import type { OrgContext } from '@/shared/interfaces/org-context.interface';
import { DocumentsService } from '@/modules/documents/documents.service';
import { AiLanguageDto } from '@/modules/ai/dto/ai-language.dto';
import { AnalysisService } from './analysis.service';
import { BidAnalysisService } from './bid-analysis.service';
import { PricingService } from './pricing.service';

class ForceDto extends AiLanguageDto {
    @ApiProperty({ required: false })
    @IsOptional()
    @IsBoolean()
    force?: boolean;
}

class BidAnalysisRequestDto extends AiLanguageDto {
    @ApiProperty({ required: false })
    @IsOptional()
    @IsUUID()
    project_id?: string;
}

class PriceOverrideDto {
    @ApiProperty({ nullable: true, description: 'Your price; null clears the override' })
    @ValidateIf((_, v) => v !== null)
    @IsNumber()
    price: number | null;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString()
    @MaxLength(1000)
    reason?: string;
}

class DocumentQuestionDto extends AiLanguageDto {
    @ApiProperty({ example: 'What documents must I submit?' })
    @IsString()
    @MinLength(3)
    @MaxLength(1000)
    question: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsUUID()
    document_id?: string;
}

const AI_THROTTLE = { default: { limit: 20, ttl: 60_000 } };

@ApiTags('AI intelligence')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Organization-Id', required: true })
@Controller()
@UseGuards(JwtGuard, OrgGuard)
export class IntelligenceController {
    constructor(
        private readonly analysis: AnalysisService,
        private readonly bids: BidAnalysisService,
        private readonly pricing: PricingService,
        private readonly documents: DocumentsService,
    ) {}

    @Post('opportunities/:id/analysis/:kind')
    @OrgRoles(OrgRole.MEMBER)
    @HttpCode(200)
    @Throttle(AI_THROTTLE)
    @ApiOperation({ summary: 'Get or generate AI summary / requirements extraction (cached per source data version)' })
    analyze(
        @CurrentOrg('id') orgId: string,
        @CurrentUser('id') userId: string,
        @Param('id', ParseUUIDPipe) id: string,
        @Param('kind', new ParseEnumPipe({ summary: 'summary', requirements: 'requirements' })) kind: 'summary' | 'requirements',
        @Body() body: ForceDto,
    ) {
        return this.analysis.getOrGenerate(id, kind === 'summary' ? AnalysisKind.SUMMARY : AnalysisKind.REQUIREMENTS, { organizationId: orgId, userId }, body?.force, body?.language);
    }

    @Get('opportunities/:id/espd')
    @ApiOperation({ summary: 'ESPD indicator and document checklist (indicative)' })
    espd(@Param('id', ParseUUIDPipe) id: string) {
        return this.analysis.espd(id);
    }

    @Post('opportunities/:id/bid-analysis')
    @OrgRoles(OrgRole.MEMBER)
    @Throttle(AI_THROTTLE)
    @ApiOperation({ summary: 'Run AI bid / no-bid analysis' })
    createBid(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: BidAnalysisRequestDto) {
        return this.bids.create(org, userId, id, dto?.project_id, dto?.language);
    }

    @Get('opportunities/:id/bid-analyses')
    listBids(@CurrentOrg('id') orgId: string, @Param('id', ParseUUIDPipe) id: string) {
        return this.bids.list(orgId, id);
    }

    @Post('opportunities/:id/price-analysis')
    @OrgRoles(OrgRole.MEMBER)
    @Throttle(AI_THROTTLE)
    @ApiOperation({ summary: 'Compute price recommendation from comparable contracts' })
    createPrice(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: AiLanguageDto) {
        return this.pricing.create(org, userId, id, dto?.language);
    }

    @Get('opportunities/:id/price-analyses')
    listPrices(@CurrentOrg('id') orgId: string, @Param('id', ParseUUIDPipe) id: string) {
        return this.pricing.list(orgId, id);
    }

    @Patch('price-analyses/:id/override')
    @OrgRoles(OrgRole.MEMBER)
    override(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: PriceOverrideDto) {
        return this.pricing.override(org, userId, id, dto.price, dto.reason);
    }

    @Get('opportunities/:id/documents')
    listDocuments(@Param('id', ParseUUIDPipe) id: string) {
        return this.documents.listForOpportunity(id);
    }

    @Get('documents/:id/file')
    @ApiOperation({ summary: 'Stream the official document inline (for in-app preview)' })
    async file(@Param('id', ParseUUIDPipe) id: string, @Res() res: Response) {
        const file = await this.documents.getFile(id);
        res.setHeader('Content-Type', file.contentType);
        res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(file.filename)}`);
        res.setHeader('Cache-Control', 'private, max-age=300');
        res.send(file.body);
    }

    @Get('external/preview')
    @Throttle({ default: { limit: 30, ttl: 60_000 } })
    @ApiOperation({ summary: 'Preview an official-portal URL: streams files inline, 204 for web pages (open the original)' })
    async previewExternal(@Query('url') url: string, @Res() res: Response) {
        const result = await this.documents.previewExternal(url ?? '');
        if (result.kind === 'page') {
            res.status(204).end();
            return;
        }
        res.setHeader('Content-Type', result.contentType);
        res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(result.filename)}`);
        res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
        res.setHeader('Cache-Control', 'private, max-age=300');
        res.send(result.body);
    }

    @Post('documents/:id/extract')
    @OrgRoles(OrgRole.MEMBER)
    @HttpCode(202)
    @ApiOperation({ summary: 'Queue text extraction for a public document' })
    extract(@Param('id', ParseUUIDPipe) id: string) {
        return this.documents.queueExtraction(id);
    }

    @Post('documents/:id/analyze')
    @OrgRoles(OrgRole.MEMBER)
    @HttpCode(200)
    @Throttle(AI_THROTTLE)
    @ApiOperation({ summary: 'AI document analysis with page references' })
    analyzeDocument(@CurrentOrg('id') orgId: string, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() body: ForceDto) {
        return this.documents.analyze(id, { organizationId: orgId, userId }, body?.force, body?.language);
    }

    @Post('opportunities/:id/documents/ask')
    @OrgRoles(OrgRole.MEMBER)
    @HttpCode(200)
    @Throttle(AI_THROTTLE)
    @ApiOperation({ summary: 'Ask a question about the tender documents' })
    ask(@CurrentOrg('id') orgId: string, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: DocumentQuestionDto) {
        if (!dto.question?.trim()) throw new BadRequestException('Question is required');
        return this.documents.ask(id, dto.question.trim(), { organizationId: orgId, userId }, dto.document_id, dto.language);
    }
}
