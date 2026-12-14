import { Controller, Delete, HttpCode, Param, ParseUUIDPipe, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { OrgRole, SavedItemType } from 'generated/prisma';
import { JwtGuard } from '@/shared/guards/jwt.guard';
import { OrgGuard } from '@/shared/guards/org.guard';
import { OrgRoles } from '@/shared/decorators/org-roles.decorator';
import { CurrentOrg } from '@/shared/decorators/current-org.decorator';
import { CurrentUser } from '@/shared/decorators/current-user.decorator';
import type { OrgContext } from '@/shared/interfaces/org-context.interface';
import { SavedItemTypePipe } from './pipes/saved-item-type.pipe';
import { SavedItemsService } from './saved-items.service';

const TYPE_PARAM = { name: 'type', enum: Object.values(SavedItemType).map((t) => t.toLowerCase()) };

@ApiTags('Saved items')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Organization-Id', required: true })
@Controller('saved-items')
@UseGuards(JwtGuard, OrgGuard)
export class SavedItemsController {
    constructor(private readonly savedItems: SavedItemsService) {}

    @Put(':type/:id')
    @OrgRoles(OrgRole.MEMBER)
    @ApiOperation({ summary: 'Save an opportunity, consultation, award or contract for the organization (idempotent)' })
    @ApiParam(TYPE_PARAM)
    save(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Param('type', SavedItemTypePipe) type: SavedItemType, @Param('id', ParseUUIDPipe) id: string) {
        return this.savedItems.save(org, userId, type, id);
    }

    @Delete(':type/:id')
    @HttpCode(200)
    @OrgRoles(OrgRole.MEMBER)
    @ApiOperation({ summary: 'Remove an opportunity, consultation, award or contract from the organization’s saved items (idempotent)' })
    @ApiParam(TYPE_PARAM)
    unsave(@CurrentOrg() org: OrgContext, @CurrentUser('id') userId: string, @Param('type', SavedItemTypePipe) type: SavedItemType, @Param('id', ParseUUIDPipe) id: string) {
        return this.savedItems.unsave(org, userId, type, id);
    }
}
