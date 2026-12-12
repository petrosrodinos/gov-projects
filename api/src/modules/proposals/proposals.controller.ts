import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, Res, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { JwtGuard } from '@/shared/guards/jwt.guard';
import { OrgGuard } from '@/shared/guards/org.guard';
import { CurrentOrg } from '@/shared/decorators/current-org.decorator';
import { CurrentUser } from '@/shared/decorators/current-user.decorator';
import { ZodValidationPipe } from '@/shared/pipes/zod.validation.pipe';
import type { OrgContext } from '@/shared/interfaces/org-context.interface';
import { PROPOSAL_EXPORT_FORMATS, ProposalExportFormat, ProposalsService } from './proposals.service';
import { CreateProposalDto, ProposalQuerySchema, RegenerateSectionDto, SaveProposalVersionDto, UpdateProposalDto, type ProposalQueryType } from './dto/proposal.dto';

@ApiTags('Proposals')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Organization-Id', required: true })
@Controller('proposals')
@UseGuards(JwtGuard, OrgGuard)
export class ProposalsController {
    constructor(private readonly proposals: ProposalsService) {}

    @Get()
    list(@CurrentOrg('id') orgId: string, @Query(new ZodValidationPipe(ProposalQuerySchema)) q: ProposalQueryType) {
        return this.proposals.list(orgId, q);
    }

    @Post()
    @Throttle({ default: { limit: 10, ttl: 60_000 } })
    @ApiOperation({ summary: 'Create a proposal (optionally with an AI draft)' })
    create(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Body() dto: CreateProposalDto) {
        return this.proposals.create(org, userId, dto);
    }

    @Get(':id')
    get(@CurrentOrg('id') orgId: string, @Param('id', ParseUUIDPipe) id: string, @Query('version') version?: string) {
        return this.proposals.get(orgId, id, version ? Number(version) : undefined);
    }

    @Patch(':id')
    update(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateProposalDto) {
        return this.proposals.update(org, userId, id, dto);
    }

    @Delete(':id')
    remove(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string) {
        return this.proposals.remove(org, userId, id);
    }

    @Post(':id/versions')
    @ApiOperation({ summary: 'Save edits as a new version' })
    saveVersion(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: SaveProposalVersionDto) {
        return this.proposals.saveVersion(org, userId, id, dto);
    }

    @Post(':id/sections/:key/regenerate')
    @HttpCode(200)
    @Throttle({ default: { limit: 20, ttl: 60_000 } })
    @ApiOperation({ summary: 'Regenerate one section with AI (not saved until a version is saved)' })
    regenerate(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Param('key') key: string, @Body() dto: RegenerateSectionDto) {
        return this.proposals.regenerateSection(org, userId, id, key, dto?.instructions, dto?.language);
    }

    @Get(':id/export')
    @ApiOperation({ summary: 'Export proposal as Markdown, HTML, PDF or Word (docx)' })
    async export(@CurrentOrg('id') orgId: string, @Param('id', ParseUUIDPipe) id: string, @Query('format') format: string, @Query('version') version: string | undefined, @Res() res: Response) {
        const resolved = (PROPOSAL_EXPORT_FORMATS as readonly string[]).includes(format) ? (format as ProposalExportFormat) : 'html';
        const file = await this.proposals.export(orgId, id, resolved, version ? Number(version) : undefined);
        res.setHeader('Content-Type', file.contentType);
        res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(file.filename)}`);
        res.send(file.body);
    }

    @Post(':id/attachments')
    @ApiConsumes('multipart/form-data')
    @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 20 * 1024 * 1024 } }))
    addAttachment(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @UploadedFile() file: any) {
        return this.proposals.addAttachment(org, userId, id, file);
    }

    @Get(':id/attachments/:attachmentId/url')
    attachmentUrl(@CurrentOrg('id') orgId: string, @Param('id', ParseUUIDPipe) id: string, @Param('attachmentId', ParseUUIDPipe) attachmentId: string) {
        return this.proposals.attachmentUrl(orgId, id, attachmentId);
    }

    @Delete(':id/attachments/:attachmentId')
    removeAttachment(@CurrentOrg() org: OrgContext, @Param('id', ParseUUIDPipe) id: string, @Param('attachmentId', ParseUUIDPipe) attachmentId: string) {
        return this.proposals.removeAttachment(org, id, attachmentId);
    }
}
