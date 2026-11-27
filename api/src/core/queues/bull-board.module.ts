import { Module, Global } from '@nestjs/common';
import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
import { ExpressAdapter } from '@bull-board/express';
import { Queue } from 'bullmq';
import { getQueueToken } from '@nestjs/bullmq';
import { ALL_QUEUES, BULL_BOARD_ADAPTER } from './queues.constants';

export const BULL_BOARD_PATH = '/bull-board';

@Global()
@Module({
    providers: [
        {
            provide: BULL_BOARD_ADAPTER,
            inject: ALL_QUEUES.map((name) => getQueueToken(name)),
            useFactory: (...queues: Queue[]) => {
                const serverAdapter = new ExpressAdapter();
                serverAdapter.setBasePath(BULL_BOARD_PATH);
                createBullBoard({ queues: queues.map((q) => new BullMQAdapter(q)), serverAdapter });
                return serverAdapter;
            },
        },
    ],
    exports: [BULL_BOARD_ADAPTER],
})
// Router + basic-auth middleware are mounted in main.ts.
export class BullBoardModule {}
