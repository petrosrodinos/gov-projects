import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { AiJobNames, Queues } from '@/core/queues/queues.constants';
import { MatchingService } from '@/modules/matching/matching.service';

/** Background AI work, rate-limited to control cost and provider quotas. */
@Processor(Queues.AI, { concurrency: 2, limiter: { max: 30, duration: 60_000 } })
export class AiProcessor extends WorkerHost {
    constructor(private readonly matching: MatchingService) {
        super();
    }

    async process(job: Job): Promise<unknown> {
        if (job.name === AiJobNames.PROJECT_AI_MATCH) {
            const match = await this.matching.refineWithAi(job.data.matchId);
            return { score: match.score };
        }
        return null;
    }
}
