import { Injectable, Logger, NotFoundException, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { COUNTRIES, SOURCES, SYSTEMS, SourceDefinition } from '@/integrations/procurement/config/source-registry';
import { SourceCode } from '@/integrations/procurement/interfaces/procurement-source.interface';

/** Ensures country / procurement-system / source rows exist and exposes source metadata. */
@Injectable()
export class SourceRegistryService implements OnApplicationBootstrap {
    private readonly logger = new Logger(SourceRegistryService.name);
    private readonly idCache = new Map<string, string>();

    constructor(
        private readonly prisma: PrismaService,
        private readonly configService: ConfigService,
    ) {}

    async onApplicationBootstrap() {
        try {
            await this.seed();
        } catch (error) {
            this.logger.error(`Source registry seed failed: ${error.message}`);
        }
    }

    async seed() {
        for (const c of COUNTRIES) {
            await this.prisma.country.upsert({ where: { code: c.code }, create: c, update: { name: c.name, currency: c.currency } });
        }
        const systemIds = new Map<string, string>();
        for (const s of SYSTEMS) {
            const row = await this.prisma.procurementSystem.upsert({
                where: { code: s.code },
                create: { code: s.code, name: s.name, country_code: s.countryCode, website: s.website },
                update: { name: s.name, website: s.website },
            });
            systemIds.set(s.code, row.id);
        }
        for (const s of SOURCES) {
            const row = await this.prisma.procurementSource.upsert({
                where: { code: s.code },
                create: {
                    code: s.code,
                    name: s.name,
                    description: s.description,
                    system_id: systemIds.get(s.systemCode)!,
                    base_url: this.baseUrl(s),
                    integration_method: s.method,
                    config: { role: s.role, schedule: s.schedule },
                },
                update: { name: s.name, description: s.description, base_url: this.baseUrl(s), integration_method: s.method, config: { role: s.role, schedule: s.schedule } },
            });
            this.idCache.set(s.code, row.id);
        }
    }

    definition(code: string): SourceDefinition {
        const def = SOURCES.find((s) => s.code === code);
        if (!def) throw new NotFoundException(`Unknown source ${code}`);
        return def;
    }

    definitions(): SourceDefinition[] {
        return SOURCES;
    }

    async sourceId(code: SourceCode | string): Promise<string> {
        const cached = this.idCache.get(code);
        if (cached) return cached;
        const row = await this.prisma.procurementSource.findUnique({ where: { code }, select: { id: true } });
        if (!row) throw new NotFoundException(`Source ${code} is not registered`);
        this.idCache.set(code, row.id);
        return row.id;
    }

    private baseUrl(s: SourceDefinition): string {
        return this.configService.get<string>(s.baseUrlEnv) ?? s.defaultBaseUrl;
    }
}
