import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { DocumentJobNames, Queues } from '@/core/queues/queues.constants';
import { DocumentsService } from '@/modules/documents/documents.service';

/** Asynchronous document download + text extraction. */
@Processor(Queues.DOCUMENTS, { concurrency: 2, lockDuration: 5 * 60_000 })
export class DocumentsProcessor extends WorkerHost {
    constructor(private readonly documents: DocumentsService) {
        super();
    }

    async process(job: Job): Promise<unknown> {
        if (job.name === DocumentJobNames.EXTRACT_TEXT) return { status: await this.documents.extract(job.data.documentId) };
        return null;
    }
}
