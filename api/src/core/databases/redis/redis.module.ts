import { Module, Global, Logger } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import type { RedisOptions } from 'ioredis';
import { REDIS_OPTIONS } from './redis.constants';
import { RedisService } from './redis.service';

@Global()
@Module({
    imports: [ConfigModule],
    providers: [
        {
            provide: REDIS_OPTIONS,
            useFactory: (configService: ConfigService): RedisOptions | null => {
                const logger = new Logger('RedisModule');
                const redisUrl = configService.get<string>('REDIS_URL');

                if (!redisUrl) {
                    logger.warn('REDIS not initialized');
                    return null;
                }

                const url = new URL(redisUrl);
                return {
                    host: url.hostname,
                    port: parseInt(url.port, 10) || 6379,
                    password: url.password ? decodeURIComponent(url.password) : undefined,
                    username: url.username ? decodeURIComponent(url.username) : undefined,
                    db: url.pathname && url.pathname.length > 1 ? Number(url.pathname.slice(1)) || 0 : 0,
                    tls: url.protocol === 'rediss:' ? {} : undefined,
                    maxRetriesPerRequest: null,
                };
            },
            inject: [ConfigService],
        },
        RedisService,
    ],
    exports: [REDIS_OPTIONS, RedisService],
})
export class RedisModule { }
