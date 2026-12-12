import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { OrgRole } from 'generated/prisma';
import { JwtGuard } from '@/shared/guards/jwt.guard';
import { OrgGuard } from '@/shared/guards/org.guard';
import { OrgRoles } from '@/shared/decorators/org-roles.decorator';
import { CurrentOrg } from '@/shared/decorators/current-org.decorator';
import { CurrentUser } from '@/shared/decorators/current-user.decorator';
import type { OrgContext } from '@/shared/interfaces/org-context.interface';
import { ProcurementAiService } from '@/modules/ai/procurement-ai.service';
import { SuggestOfferDto } from './dto/suggest-offer.dto';
import { OrganizationsService } from './services/organizations.service';
import { InvitationsService } from './services/invitations.service';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import { UpdateOrganizationDto } from './dto/update-organization.dto';
import { AcceptInvitationDto, CreateInvitationDto, UpdateMemberRoleDto } from './dto/member.dto';

@ApiTags('Organizations')
@ApiBearerAuth()
@Controller('organizations')
@UseGuards(JwtGuard)
export class OrganizationsController {
    constructor(
        private readonly organizations: OrganizationsService,
        private readonly invitations: InvitationsService,
        private readonly ai: ProcurementAiService,
    ) {}

    @Post('suggest-offer')
    @Throttle({ default: { limit: 10, ttl: 60_000 } })
    @ApiOperation({ summary: 'AI-propose the "what you offer" profile fields from the organization description (onboarding)' })
    async suggestOffer(@CurrentUser('id') userId: string, @Body() dto: SuggestOfferDto) {
        const context = [`Company name: ${dto.name}`, dto.website ? `Website: ${dto.website}` : null, `Description:\n${dto.description}`].filter(Boolean).join('\n');
        const language = await this.ai.resolveLanguage(userId, dto.language);
        const { output } = await this.ai.suggestOrganizationOffer(context, { userId, language });
        const cpvs = await this.organizations.validCpvCodes(output.cpv_codes);
        return { ...output, cpv_codes: cpvs.map((c) => c.code), cpv_labels: Object.fromEntries(cpvs.map((c) => [c.code, c.label])) };
    }

    @Get()
    @ApiOperation({ summary: 'Organizations the current user belongs to' })
    list(@CurrentUser('id') userId: string) {
        return this.organizations.listForUser(userId);
    }

    @Post()
    @ApiOperation({ summary: 'Create an organization (creator becomes owner)' })
    create(@CurrentUser('id') userId: string, @Body() dto: CreateOrganizationDto) {
        return this.organizations.create(userId, dto);
    }

    @Get('current')
    @UseGuards(OrgGuard)
    @ApiHeader({ name: 'X-Organization-Id', required: true })
    @ApiOperation({ summary: 'Active organization profile' })
    current(@CurrentOrg() org: OrgContext) {
        return this.organizations.get(org);
    }

    @Patch('current')
    @UseGuards(OrgGuard)
    @OrgRoles(OrgRole.ADMIN)
    @ApiHeader({ name: 'X-Organization-Id', required: true })
    @ApiOperation({ summary: 'Update organization profile (admins)' })
    update(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Body() dto: UpdateOrganizationDto) {
        return this.organizations.update(org, userId, dto);
    }

    @Get('current/members')
    @UseGuards(OrgGuard)
    @ApiHeader({ name: 'X-Organization-Id', required: true })
    members(@CurrentOrg('id') orgId: string) {
        return this.organizations.members(orgId);
    }

    @Patch('current/members/:userId')
    @UseGuards(OrgGuard)
    @OrgRoles(OrgRole.ADMIN)
    @ApiHeader({ name: 'X-Organization-Id', required: true })
    updateMember(@CurrentOrg() org: OrgContext, @CurrentUser('id') actorId: string, @Param('userId', ParseUUIDPipe) userId: string, @Body() dto: UpdateMemberRoleDto) {
        return this.organizations.updateMemberRole(org, actorId, userId, dto.role);
    }

    @Delete('current/members/:userId')
    @UseGuards(OrgGuard)
    @ApiHeader({ name: 'X-Organization-Id', required: true })
    @ApiOperation({ summary: 'Remove a member (admins) or leave the organization (self)' })
    removeMember(@CurrentOrg() org: OrgContext, @CurrentUser('id') actorId: string, @Param('userId', ParseUUIDPipe) userId: string) {
        return this.organizations.removeMember(org, actorId, userId);
    }

    @Get('current/invitations')
    @UseGuards(OrgGuard)
    @OrgRoles(OrgRole.ADMIN)
    @ApiHeader({ name: 'X-Organization-Id', required: true })
    listInvitations(@CurrentOrg('id') orgId: string) {
        return this.invitations.list(orgId);
    }

    @Post('current/invitations')
    @UseGuards(OrgGuard)
    @OrgRoles(OrgRole.ADMIN)
    @Throttle({ default: { limit: 30, ttl: 60_000 } })
    @ApiHeader({ name: 'X-Organization-Id', required: true })
    invite(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Body() dto: CreateInvitationDto) {
        return this.invitations.create(org, userId, dto);
    }

    @Post('current/invitations/:id/resend')
    @UseGuards(OrgGuard)
    @OrgRoles(OrgRole.ADMIN)
    @Throttle({ default: { limit: 10, ttl: 60_000 } })
    @ApiHeader({ name: 'X-Organization-Id', required: true })
    resendInvitation(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string) {
        return this.invitations.resend(org, userId, id);
    }

    @Post('current/invitations/:id/link')
    @UseGuards(OrgGuard)
    @OrgRoles(OrgRole.ADMIN)
    @Throttle({ default: { limit: 30, ttl: 60_000 } })
    @ApiHeader({ name: 'X-Organization-Id', required: true })
    generateInvitationLink(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string) {
        return this.invitations.generateLink(org, userId, id);
    }

    @Delete('current/invitations/:id')
    @UseGuards(OrgGuard)
    @OrgRoles(OrgRole.ADMIN)
    @ApiHeader({ name: 'X-Organization-Id', required: true })
    revokeInvitation(@CurrentOrg('id') orgId: string, @Param('id', ParseUUIDPipe) id: string) {
        return this.invitations.revoke(orgId, id);
    }
}

@ApiTags('Invitations')
@Controller('invitations')
export class InvitationsController {
    constructor(private readonly invitations: InvitationsService) {}

    @Get('lookup')
    @Throttle({ default: { limit: 20, ttl: 60_000 } })
    @ApiOperation({ summary: 'Public lookup of an invitation by token' })
    lookup(@Query('token') token: string) {
        return this.invitations.lookup(token ?? '');
    }

    @Post('accept')
    @UseGuards(JwtGuard)
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Accept an invitation (email must match)' })
    accept(@CurrentUser('id') userId: string, @Body() dto: AcceptInvitationDto) {
        return this.invitations.accept(userId, dto.token);
    }
}
