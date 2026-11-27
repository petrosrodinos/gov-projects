import { Module, Global } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import type { RedisOptions } from 'ioredis';
import { REDIS_OPTIONS } from '../databases/redis/redis.constants';
import { ALL_QUEUES, DEFAULT_JOB_OPTIONS } from './queues.constants';

@Global()
@Module({
    imports: [
        BullModule.forRootAsync({
            inject: [REDIS_OPTIONS],
            useFactory: (redisOptions: RedisOptions | null) => {
                if (!redisOptions) {
                    throw new Error('BULLMQ not initialized: REDIS_URL is required for background jobs');
                }
                return { connection: redisOptions, defaultJobOptions: DEFAULT_JOB_OPTIONS, prefix: 'ppi-bull' };
            },
        }),
        BullModule.registerQueue(...ALL_QUEUES.map((name) => ({ name }))),
    ],
    exports: [BullModule],
})
export class QueuesModule { }
