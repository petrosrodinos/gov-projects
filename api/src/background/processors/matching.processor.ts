import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { MatchingJobNames, Queues } from '@/core/queues/queues.constants';
import { MatchingService } from '@/modules/matching/matching.service';

@Processor(Queues.MATCHING, { concurrency: 2, lockDuration: 10 * 60_000 })
export class MatchingProcessor extends WorkerHost {
    private readonly logger = new Logger(MatchingProcessor.name);

    constructor(private readonly matching: MatchingService) {
        super();
    }

    async process(job: Job): Promise<unknown> {
        switch (job.name) {
            case MatchingJobNames.MATCH_OPPORTUNITIES:
                return { matched: await this.matching.matchOpportunities(job.data.opportunityIds ?? []) };
            case MatchingJobNames.MATCH_PROJECT:
                return { matched: await this.matching.matchProject(job.data.projectId) };
            default:
                this.logger.warn(`Unknown matching job ${job.name}`);
                return null;
        }
    }
}
