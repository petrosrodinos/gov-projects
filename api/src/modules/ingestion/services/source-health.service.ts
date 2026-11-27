import { Injectable, Logger } from '@nestjs/common';
import { Prisma, SourceHealth } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { SourceHttpClient } from '@/integrations/procurement/http/source-http.client';
import { HealthCheckResult, SourceCodes } from '@/integrations/procurement/interfaces/procurement-source.interface';
import { KimdisAdapter } from '@/integrations/procurement/adapters/kimdis/kimdis.adapter';
import { ConsultationsAdapter } from '@/integrations/procurement/adapters/consultations/consultations.adapter';
import { EsidisServicesAdapter, EsidisWorksAdapter } from '@/integrations/procurement/adapters/esidis/esidis.adapter';
import { CpvAdapter } from '@/integrations/procurement/adapters/cpv/cpv.adapter';
import { TechSpecsAdapter } from '@/integrations/procurement/adapters/tech-specs/tech-specs.adapter';

/** Source health (spec §46): ONLINE / DEGRADED / OFFLINE plus response time and error rate. */
@Injectable()
export class SourceHealthService {
    private readonly logger = new Logger(SourceHealthService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly http: SourceHttpClient,
        private readonly kimdis: KimdisAdapter,
        private readonly consultations: ConsultationsAdapter,
        private readonly esidisServices: EsidisServicesAdapter,
        private readonly esidisWorks: EsidisWorksAdapter,
        private readonly cpv: CpvAdapter,
        private readonly techSpecs: TechSpecsAdapter,
    ) {}

    private adapterFor(code: string): { healthCheck(): Promise<HealthCheckResult> } | null {
        switch (code) {
            case SourceCodes.KIMDIS:
                return this.kimdis;
            case SourceCodes.CONSULTATIONS:
                return this.consultations;
            case SourceCodes.ESIDIS_SERVICES:
                return this.esidisServices;
            case SourceCodes.ESIDIS_WORKS:
                return this.esidisWorks;
            case SourceCodes.CPV:
                return this.cpv;
            case SourceCodes.TECH_SPECS:
                return this.techSpecs;
            default:
                return null;
        }
    }

    async checkAll(): Promise<void> {
        const sources = await this.prisma.procurementSource.findMany({ where: { enabled: true }, select: { code: true } });
        for (const s of sources) {
            await this.check(s.code).catch((e) => this.logger.warn(`Health check ${s.code} failed: ${e.message}`));
        }
    }

    async check(code: string): Promise<HealthCheckResult | null> {
        const adapter = this.adapterFor(code);
        if (!adapter) return null;
        const result = await adapter.healthCheck();
        const errorRate = await this.computeErrorRate(code);
        const circuit = await this.http.getCircuitState(code);
        const health = circuit.open ? SourceHealth.OFFLINE : errorRate > 0.5 && result.health === SourceHealth.ONLINE ? SourceHealth.DEGRADED : result.health;

        await this.prisma.procurementSource.update({
            where: { code },
            data: {
                health,
                last_health_check_at: new Date(),
                avg_response_ms: result.responseMs ?? undefined,
                error_rate: errorRate,
                circuit_open_until: circuit.until ? new Date(circuit.until) : null,
                ...(result.message && health !== SourceHealth.ONLINE ? { last_error: result.message } : {}),
            },
        });
        return { ...result, health };
    }

    /** Failed share of the last 20 sync jobs. */
    async computeErrorRate(code: string): Promise<number> {
        const jobs = await this.prisma.syncJob.findMany({
            where: { source: { code }, status: { in: ['SUCCEEDED', 'FAILED', 'PARTIAL'] } },
            orderBy: { created_at: 'desc' },
            take: 20,
            select: { status: true },
        });
        if (!jobs.length) return 0;
        return jobs.filter((j) => j.status === 'FAILED').length / jobs.length + (jobs.filter((j) => j.status === 'PARTIAL').length / jobs.length) * 0.5;
    }

    async recordSyncOutcome(code: string, outcome: { success: boolean; error?: string; records?: number; responseMs?: number }) {
        const data: Prisma.ProcurementSourceUpdateInput = outcome.success
            ? { last_success_at: new Date(), consecutive_failures: 0, health: SourceHealth.ONLINE, records_retrieved: { increment: outcome.records ?? 0 } }
            : { last_failure_at: new Date(), last_error: outcome.error?.slice(0, 2000), consecutive_failures: { increment: 1 } };
        const updated = await this.prisma.procurementSource.update({ where: { code }, data, select: { consecutive_failures: true } });
        if (!outcome.success) {
            await this.prisma.procurementSource.update({
                where: { code },
                data: { health: updated.consecutive_failures >= 3 ? SourceHealth.OFFLINE : SourceHealth.DEGRADED },
            });
        }
        const errorRate = await this.computeErrorRate(code);
        await this.prisma.procurementSource.update({ where: { code }, data: { error_rate: errorRate, ...(outcome.responseMs ? { avg_response_ms: outcome.responseMs } : {}) } });
    }
}
