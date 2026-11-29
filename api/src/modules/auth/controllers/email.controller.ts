import { Body, Controller, Delete, Get, HttpCode, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { JwtGuard } from '@/shared/guards/jwt.guard';
import { CurrentUser } from '@/shared/decorators/current-user.decorator';
import { EmailAuthService } from '../services/email.service';
import { AccountDeletionService } from '../services/account-deletion.service';
import { DeleteAccountDto } from '../dto/delete-account.dto';
import { RegisterEmailDto } from '../dto/register-email.dto';
import { LoginEmailDto } from '../dto/login-email.dto';
import { UpdateProfileDto } from '../dto/update-profile.dto';
import { AuthResponse } from '../entities/auth-response.entity';
import { WaitlistDto } from '../dto/waitlist.dto';

const meta = (req: Request) => ({ ip: req.ip ?? null, userAgent: req.headers['user-agent'] ?? null });

@ApiTags('Email Authentication')
@Controller('auth')
export class EmailAuthController {
    constructor(
        private readonly authService: EmailAuthService,
        private readonly accountDeletion: AccountDeletionService,
    ) {}

    @Post('email/register')
    @Throttle({ default: { limit: 10, ttl: 60_000 } })
    @ApiOperation({ summary: 'Register a new user with email and password' })
    @ApiBody({ type: RegisterEmailDto })
    @ApiResponse({ status: 201, type: AuthResponse })
    @ApiResponse({ status: 409, description: 'User with this email already exists' })
    registerWithEmail(@Body() dto: RegisterEmailDto, @Req() req: Request) {
        return this.authService.registerWithEmail(dto, meta(req));
    }

    @Post('email/login')
    @HttpCode(200)
    @Throttle({ default: { limit: 10, ttl: 60_000 } })
    @ApiOperation({ summary: 'Login user with email and password' })
    @ApiBody({ type: LoginEmailDto })
    @ApiResponse({ status: 200, type: AuthResponse })
    @ApiResponse({ status: 401, description: 'Invalid credentials' })
    loginWithEmail(@Body() dto: LoginEmailDto, @Req() req: Request) {
        return this.authService.loginWithEmail(dto, meta(req));
    }

    @Post('email/refresh-token')
    @HttpCode(200)
    @UseGuards(JwtGuard)
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Issue a fresh access token for the current user' })
    refresh(@CurrentUser('id') userId: string) {
        return this.authService.refresh(userId);
    }

    @Get('me')
    @UseGuards(JwtGuard)
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Current user with organization memberships' })
    me(@CurrentUser('id') userId: string) {
        return this.authService.me(userId);
    }

    @Patch('me')
    @UseGuards(JwtGuard)
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Update profile / change password' })
    updateMe(@CurrentUser('id') userId: string, @Body() dto: UpdateProfileDto) {
        return this.authService.updateProfile(userId, dto);
    }

    @Delete('me')
    @UseGuards(JwtGuard)
    @Throttle({ default: { limit: 5, ttl: 60_000 } })
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Permanently delete the current account and its data (requires password)' })
    deleteMe(@CurrentUser('id') userId: string, @Body() dto: DeleteAccountDto) {
        return this.accountDeletion.deleteAccount(userId, dto.password);
    }

    @Post('email/waitlist')
    @Throttle({ default: { limit: 5, ttl: 60_000 } })
    @ApiOperation({ summary: 'Join the waitlist' })
    @ApiBody({ type: WaitlistDto })
    waitlist(@Body() dto: WaitlistDto) {
        return this.authService.waitlist(dto);
    }
}
