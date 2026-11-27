import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { RedisService } from '@/core/databases/redis/redis.service';
import { CpvAdapter } from '@/integrations/procurement/adapters/cpv/cpv.adapter';

const CHUNK = 500;

/** Imports the complete CPV hierarchy (≈9.4k codes) — idempotent, hash-free upsert. */
@Injectable()
export class CpvSyncService {
    private readonly logger = new Logger(CpvSyncService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly redis: RedisService,
        private readonly cpv: CpvAdapter,
    ) {}

    async sync(): Promise<{ fetched: number; created: number; updated: number }> {
        const items = await this.cpv.fetchAll();
        const existing = new Set((await this.prisma.cpv.findMany({ select: { code: true } })).map((c) => c.code));

        // Parents first so the self-relation FK is always satisfied.
        const ordered = [...items].sort((a, b) => a.level - b.level);
        const toCreate = ordered.filter((i) => !existing.has(i.code));
        const toUpdate = ordered.filter((i) => existing.has(i.code));

        for (let level = 1; level <= 10; level++) {
            const batch = toCreate.filter((i) => i.level === level);
            for (let i = 0; i < batch.length; i += CHUNK) {
                await this.prisma.cpv.createMany({
                    data: batch.slice(i, i + CHUNK).map((c) => ({
                        code: c.code,
                        digits: c.digits,
                        parent_code: c.parentCode,
                        level: c.level,
                        description_el: c.descriptionEl,
                        description_en: c.descriptionEn,
                        category: c.category,
                    })),
                    skipDuplicates: true,
                });
            }
        }

        for (let i = 0; i < toUpdate.length; i += CHUNK) {
            await this.prisma.$transaction(
                toUpdate.slice(i, i + CHUNK).map((c) =>
                    this.prisma.cpv.update({ where: { code: c.code }, data: { description_el: c.descriptionEl, description_en: c.descriptionEn, category: c.category, parent_code: c.parentCode, level: c.level } }),
                ),
            );
        }

        await this.redis.del('cpv:roots', 'cpv:map');
        this.logger.log(`CPV sync: ${items.length} fetched, ${toCreate.length} created, ${toUpdate.length} updated`);
        return { fetched: items.length, created: toCreate.length, updated: toUpdate.length };
    }
}
