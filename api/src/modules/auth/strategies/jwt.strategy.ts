import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { RedisService } from '@/core/databases/redis/redis.service';

const USER_CACHE_TTL_SECONDS = 60;

export const userAuthCacheKey = (userId: string) => `auth-user:${userId}`;

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
    constructor(
        config: ConfigService,
        private readonly prisma: PrismaService,
        private readonly redis: RedisService,
    ) {
        super({
            jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
            secretOrKey: config.get('JWT_SECRET'),
            ignoreExpiration: false,
        });
    }

    /** Re-reads role/active flag (cached briefly) so deactivation and role changes take effect quickly. */
    async validate(payload: { id: string; role: string }) {
        if (!payload?.id) throw new UnauthorizedException('Invalid token');
        const key = userAuthCacheKey(payload.id);
        let user = await this.redis.get<{ id: string; role: string; is_active: boolean }>(key);
        if (!user) {
            user = await this.prisma.user.findUnique({ where: { id: payload.id }, select: { id: true, role: true, is_active: true } });
            if (user) await this.redis.set(key, user, USER_CACHE_TTL_SECONDS);
        }
        if (!user || !user.is_active) throw new UnauthorizedException('Account not available');
        return { id: user.id, role: user.role };
    }
}
