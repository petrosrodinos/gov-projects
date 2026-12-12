import { Injectable, UnauthorizedException, ConflictException, BadRequestException, HttpException, ForbiddenException, Logger } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { CreateJwtService } from '@/shared/utils/jwt/jwt.service';
import { ResendMailService } from '@/integrations/notifications/resend/services/mail.service';
import { EmailConfig } from '@/shared/config/email';
import { AuditActions, AuditService } from '@/modules/audit/audit.service';
import { InvitationsService } from '@/modules/organizations/services/invitations.service';
import { RegisterEmailDto } from '../dto/register-email.dto';
import { LoginEmailDto } from '../dto/login-email.dto';
import { AuthRoles } from '../interfaces/auth.interface';
import { WaitlistDto } from '../dto/waitlist.dto';
import { Language } from 'generated/prisma';

export interface RequestMeta {
    ip?: string | null;
    userAgent?: string | null;
}

const PUBLIC_USER_SELECT = { id: true, email: true, full_name: true, role: true, language: true, phone: true, last_login_at: true, created_at: true, updated_at: true } as const;

@Injectable()
export class EmailAuthService {
    private readonly logger = new Logger(EmailAuthService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly jwtService: CreateJwtService,
        private readonly mailService: ResendMailService,
        private readonly audit: AuditService,
        private readonly invitations: InvitationsService,
    ) {}

    async registerWithEmail(dto: RegisterEmailDto, meta: RequestMeta = {}) {
        const email = dto.email.trim().toLowerCase();
        const existingUser = await this.prisma.user.findUnique({ where: { email } });
        if (existingUser?.password) throw new ConflictException('User with this email already exists');

        const hashedPassword = await bcrypt.hash(dto.password, 10);
        const user = existingUser
            ? // Waitlisted users (no password) can complete registration.
              await this.prisma.user.update({ where: { id: existingUser.id }, data: { password: hashedPassword, full_name: dto.full_name ?? existingUser.full_name }, select: PUBLIC_USER_SELECT })
            : await this.prisma.user.create({ data: { email, password: hashedPassword, full_name: dto.full_name?.trim() || null, role: AuthRoles.USER }, select: PUBLIC_USER_SELECT });

        if (dto.invitation_token) {
            try {
                await this.invitations.accept(user.id, dto.invitation_token);
            } catch (error) {
                this.logger.warn(`Invitation on signup not accepted: ${error.message}`);
            }
        }

        this.audit.log({ action: AuditActions.REGISTER, userId: user.id, ip: meta.ip, userAgent: meta.userAgent });
        return this.issue(user);
    }

    async loginWithEmail(dto: LoginEmailDto, meta: RequestMeta = {}) {
        const email = dto.email.trim().toLowerCase();
        const user = await this.prisma.user.findUnique({ where: { email } });

        if (!user || !user.password || !(await bcrypt.compare(dto.password, user.password))) {
            throw new UnauthorizedException('Invalid credentials');
        }
        if (!user.is_active) throw new ForbiddenException('This account has been deactivated');

        const updated = await this.prisma.user.update({ where: { id: user.id }, data: { last_login_at: new Date() }, select: PUBLIC_USER_SELECT });
        this.audit.log({ action: AuditActions.LOGIN, userId: user.id, ip: meta.ip, userAgent: meta.userAgent });
        return this.issue(updated);
    }

    async refresh(userId: string) {
        const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { ...PUBLIC_USER_SELECT, is_active: true } });
        if (!user || !user.is_active) throw new UnauthorizedException('Account not available');
        return this.issue(user);
    }

    async me(userId: string) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: {
                ...PUBLIC_USER_SELECT,
                memberships: {
                    select: { role: true, organization: { select: { id: true, name: true, slug: true } } },
                    orderBy: { created_at: 'asc' },
                },
            },
        });
        if (!user) throw new UnauthorizedException('Account not available');
        return {
            ...user,
            memberships: user.memberships.map((m) => ({ role: m.role, organization_id: m.organization.id, organization_name: m.organization.name, organization_slug: m.organization.slug })),
        };
    }

    async updateProfile(userId: string, data: { full_name?: string; language?: Language; current_password?: string; new_password?: string }) {
        const update: { full_name?: string; language?: Language; password?: string } = {};
        if (data.full_name !== undefined) update.full_name = data.full_name.trim();
        if (data.language !== undefined) update.language = data.language;
        if (data.new_password) {
            const user = await this.prisma.user.findUnique({ where: { id: userId } });
            if (!user?.password || !data.current_password || !(await bcrypt.compare(data.current_password, user.password))) {
                throw new BadRequestException('Current password is incorrect');
            }
            update.password = await bcrypt.hash(data.new_password, 10);
        }
        return this.prisma.user.update({ where: { id: userId }, data: update, select: PUBLIC_USER_SELECT });
    }

    async waitlist(dto: WaitlistDto) {
        try {
            const existingUser = await this.prisma.user.findUnique({ where: { email: dto.email } });
            if (existingUser) return { message: 'You are already in the waitlist', code: 'WAITLIST_ALREADY_EXISTS' };

            await this.prisma.user.create({ data: { email: dto.email, password: '', role: AuthRoles.USER } });
            await this.mailService.sendEmail({
                to: dto.email,
                from: EmailConfig.email_addresses.alert,
                subject: EmailConfig.templates.waitlist.subject,
                template_id: EmailConfig.templates.waitlist.template_id,
            });
            return { message: 'You have been successfully added to the waitlist', code: 'WAITLIST_SUCCESS' };
        } catch (error) {
            if (error instanceof HttpException) throw error;
            throw new BadRequestException('Failed to waitlist user');
        }
    }

    private async issue(user: { id: string; role: string } & Record<string, unknown>) {
        const token = await this.jwtService.signToken({ id: user.id, role: user.role });
        const expires_in = this.jwtService.getExpirationTime(token);
        return { access_token: token, expires_in, user };
    }
}
