import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosError, AxiosRequestConfig, AxiosResponse } from 'axios';
import { RedisService } from '@/core/databases/redis/redis.service';

export class SourceUnavailableError extends Error {
    constructor(
        public readonly sourceCode: string,
        message: string,
        public readonly status?: number,
        public readonly endpoint?: string,
    ) {
        super(message);
        this.name = 'SourceUnavailableError';
    }
}

export class CircuitOpenError extends SourceUnavailableError {
    constructor(sourceCode: string, until: number) {
        super(sourceCode, `Circuit open for ${sourceCode} until ${new Date(until).toISOString()}`);
        this.name = 'CircuitOpenError';
    }
}

interface RequestOptions extends AxiosRequestConfig {
    sourceCode: string;
    /** Retries for network errors, 429 and 5xx (default 3). */
    retries?: number;
}

const CIRCUIT_FAILURE_THRESHOLD = 5;
const CIRCUIT_OPEN_SECONDS = 10 * 60;
const USER_AGENT = 'ProcurementIntelligencePlatform/1.0 (+public open-data client)';

/**
 * Polite HTTP client for government sources: per-source throttling (shared across
 * instances via Redis), timeouts, retries with exponential backoff + jitter, Retry-After
 * support and a circuit breaker so one broken source cannot cascade.
 */
@Injectable()
export class SourceHttpClient {
    private readonly logger = new Logger(SourceHttpClient.name);
    private readonly lastRequestAt = new Map<string, number>();
    private readonly maxPerMinute: number;
    private readonly timeoutMs: number;

    constructor(
        private readonly redis: RedisService,
        configService: ConfigService,
    ) {
        this.maxPerMinute = Number(configService.get('SOURCE_MAX_REQUESTS_PER_MINUTE') ?? 40);
        this.timeoutMs = Number(configService.get('SOURCE_REQUEST_TIMEOUT_MS') ?? 30000);
    }

    async request<T = unknown>(options: RequestOptions): Promise<AxiosResponse<T> & { durationMs: number }> {
        const { sourceCode, retries = 3, ...config } = options;
        await this.assertCircuitClosed(sourceCode);

        let attempt = 0;
        for (;;) {
            attempt++;
            await this.throttle(sourceCode);
            const started = Date.now();
            try {
                const response = await axios.request<T>({
                    timeout: this.timeoutMs,
                    ...config,
                    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json', ...(config.headers ?? {}) },
                });
                await this.recordSuccess(sourceCode);
                return Object.assign(response, { durationMs: Date.now() - started });
            } catch (error) {
                const axiosError = error as AxiosError;
                const status = axiosError.response?.status;
                const retryable = !status || status === 429 || status >= 500;

                if (status === 404) {
                    // Not found is a valid answer, not a source failure.
                    throw new SourceUnavailableError(sourceCode, 'Not found', 404, config.url);
                }

                // Rate-limited: back off much longer and allow more attempts than for other errors.
                const maxAttempts = status === 429 ? Math.max(retries, 6) : retries;
                if (!retryable || attempt > maxAttempts) {
                    await this.recordFailure(sourceCode);
                    throw new SourceUnavailableError(sourceCode, `${axiosError.message}${status ? ` (HTTP ${status})` : ''}`, status, config.url);
                }

                const retryAfter = Number(axiosError.response?.headers?.['retry-after']);
                const base = status === 429 ? Math.min(120_000, 15_000 * 2 ** (attempt - 1)) : Math.min(30_000, 1000 * 2 ** (attempt - 1));
                const backoff = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : base + Math.random() * 1000;
                if (status === 429) this.penalize(sourceCode, backoff);
                this.logger.warn(`[${sourceCode}] ${config.method ?? 'GET'} ${config.url} failed (${status ?? axiosError.code}); retry ${attempt}/${maxAttempts} in ${Math.round(backoff)}ms`);
                await this.sleep(backoff);
            }
        }
    }

    async getCircuitState(sourceCode: string): Promise<{ open: boolean; until: number | null; failures: number }> {
        const until = await this.redis.get<number>(`circuit:${sourceCode}:open_until`);
        const failures = (await this.redis.get<number>(`circuit:${sourceCode}:failures`)) ?? 0;
        return { open: !!until && until > Date.now(), until: until ?? null, failures };
    }

    async resetCircuit(sourceCode: string): Promise<void> {
        await this.redis.del(`circuit:${sourceCode}:open_until`, `circuit:${sourceCode}:failures`);
    }

    private async assertCircuitClosed(sourceCode: string) {
        const until = await this.redis.get<number>(`circuit:${sourceCode}:open_until`);
        if (until && until > Date.now()) throw new CircuitOpenError(sourceCode, until);
    }

    private async recordSuccess(sourceCode: string) {
        await this.redis.set(`circuit:${sourceCode}:failures`, 0, 3600);
    }

    private async recordFailure(sourceCode: string) {
        const failures = ((await this.redis.get<number>(`circuit:${sourceCode}:failures`)) ?? 0) + 1;
        await this.redis.set(`circuit:${sourceCode}:failures`, failures, 3600);
        if (failures >= CIRCUIT_FAILURE_THRESHOLD) {
            this.logger.error(`[${sourceCode}] circuit opened after ${failures} consecutive failures`);
            await this.redis.set(`circuit:${sourceCode}:open_until`, Date.now() + CIRCUIT_OPEN_SECONDS * 1000, CIRCUIT_OPEN_SECONDS);
        }
    }

    /** Spaces requests evenly in-process and caps the per-minute count across instances. */
    private async throttle(sourceCode: string) {
        const minIntervalMs = Math.ceil(60_000 / this.maxPerMinute);
        const last = this.lastRequestAt.get(sourceCode) ?? 0;
        const wait = last + minIntervalMs - Date.now();
        if (wait > 0) await this.sleep(wait);

        for (let i = 0; i < 10; i++) {
            const windowKey = `ratelimit:${sourceCode}:${Math.floor(Date.now() / 60_000)}`;
            const count = await this.redis.increment(windowKey, 70);
            if (count <= this.maxPerMinute) break;
            await this.sleep(60_000 - (Date.now() % 60_000) + 50);
        }
        this.lastRequestAt.set(sourceCode, Date.now());
    }

    /** After a 429, hold back every request to that source in this process for the backoff period. */
    private penalize(sourceCode: string, ms: number) {
        this.lastRequestAt.set(sourceCode, Date.now() + ms);
    }

    private sleep(ms: number) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }
}
