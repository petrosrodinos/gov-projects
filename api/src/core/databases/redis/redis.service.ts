import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis, { type RedisOptions } from 'ioredis';
import { REDIS_OPTIONS } from './redis.constants';

interface MemoryEntry {
    value: string;
    expiresAt: number | null;
}

/**
 * Thin Redis facade used for caching, rate limiting, distributed locks and temporary
 * job state. Falls back to a bounded in-process store when Redis is not configured so
 * the API still boots in degraded mode (caching becomes per-instance).
 */
@Injectable()
export class RedisService implements OnModuleDestroy {
    private readonly logger = new Logger(RedisService.name);
    private readonly client: Redis | null;
    private readonly memory = new Map<string, MemoryEntry>();
    private static readonly MEMORY_MAX_KEYS = 5000;
    private readonly prefix = 'ppi:';

    constructor(@Inject(REDIS_OPTIONS) options: RedisOptions | null) {
        if (options) {
            this.client = new Redis({ ...options, lazyConnect: false, enableOfflineQueue: true });
            this.client.on('error', (error) => this.logger.warn(`Redis error: ${error.message}`));
        } else {
            this.client = null;
            this.logger.warn('REDIS_URL not set — using in-memory cache fallback');
        }
    }

    get isRedisAvailable(): boolean {
        return !!this.client && this.client.status === 'ready';
    }

    async get<T>(key: string): Promise<T | null> {
        try {
            const raw = this.isRedisAvailable ? await this.client!.get(this.prefix + key) : this.memoryGet(key);
            return raw ? (JSON.parse(raw) as T) : null;
        } catch (error) {
            this.logger.warn(`Cache get failed for ${key}: ${error.message}`);
            return null;
        }
    }

    async set(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
        const raw = JSON.stringify(value);
        try {
            if (this.isRedisAvailable) {
                if (ttlSeconds) await this.client!.set(this.prefix + key, raw, 'EX', Math.ceil(ttlSeconds));
                else await this.client!.set(this.prefix + key, raw);
                return;
            }
            this.memorySet(key, raw, ttlSeconds);
        } catch (error) {
            this.logger.warn(`Cache set failed for ${key}: ${error.message}`);
        }
    }

    async del(...keys: string[]): Promise<void> {
        if (!keys.length) return;
        try {
            if (this.isRedisAvailable) await this.client!.del(...keys.map((k) => this.prefix + k));
            keys.forEach((k) => this.memory.delete(k));
        } catch (error) {
            this.logger.warn(`Cache delete failed: ${error.message}`);
        }
    }

    /** Adds a member to a set and (re)sets the set's expiry. */
    async addToSet(key: string, member: string, ttlSeconds?: number): Promise<void> {
        try {
            if (this.isRedisAvailable) {
                const k = this.prefix + key;
                await this.client!.sadd(k, member);
                if (ttlSeconds) await this.client!.expire(k, Math.ceil(ttlSeconds));
                return;
            }
            const members = new Set<string>(JSON.parse(this.memoryGet(key) ?? '[]'));
            members.add(member);
            this.memorySet(key, JSON.stringify([...members]), ttlSeconds);
        } catch (error) {
            this.logger.warn(`Set add failed for ${key}: ${error.message}`);
        }
    }

    async setMembers(key: string): Promise<string[]> {
        try {
            if (this.isRedisAvailable) return await this.client!.smembers(this.prefix + key);
            return JSON.parse(this.memoryGet(key) ?? '[]');
        } catch (error) {
            this.logger.warn(`Set read failed for ${key}: ${error.message}`);
            return [];
        }
    }

    /** Cache-aside helper. */
    async remember<T>(key: string, ttlSeconds: number, factory: () => Promise<T>): Promise<T> {
        const cached = await this.get<T>(key);
        if (cached !== null) return cached;
        const value = await factory();
        if (value !== undefined && value !== null) await this.set(key, value, ttlSeconds);
        return value;
    }

    /** Fixed-window counter; returns the count after increment. */
    async increment(key: string, windowSeconds: number): Promise<number> {
        if (this.isRedisAvailable) {
            const k = this.prefix + key;
            const count = await this.client!.incr(k);
            if (count === 1) await this.client!.expire(k, windowSeconds);
            return count;
        }
        const current = Number(this.memoryGet(key) ?? 0) + 1;
        const existing = this.memory.get(key);
        this.memorySet(key, String(current), existing?.expiresAt ? (existing.expiresAt - Date.now()) / 1000 : windowSeconds);
        return current;
    }

    /** Stores the key only if it does not exist yet (SET NX). Returns whether it was stored, e.g. for one-time ids. */
    async setIfAbsent(key: string, value: unknown, ttlSeconds: number): Promise<boolean> {
        const raw = JSON.stringify(value);
        if (this.isRedisAvailable) return (await this.client!.set(this.prefix + key, raw, 'EX', Math.max(1, Math.ceil(ttlSeconds)), 'NX')) === 'OK';
        if (this.memoryGet(key)) return false;
        this.memorySet(key, raw, ttlSeconds);
        return true;
    }

    /** Best-effort distributed lock (SET NX). Returns a release function or null. */
    async acquireLock(key: string, ttlSeconds: number): Promise<(() => Promise<void>) | null> {
        const lockKey = `lock:${key}`;
        const token = `${process.pid}-${Date.now()}-${Math.random()}`;
        if (this.isRedisAvailable) {
            const ok = await this.client!.set(this.prefix + lockKey, token, 'EX', ttlSeconds, 'NX');
            if (ok !== 'OK') return null;
            return async () => {
                const current = await this.client!.get(this.prefix + lockKey);
                if (current === token) await this.client!.del(this.prefix + lockKey);
            };
        }
        if (this.memoryGet(lockKey)) return null;
        this.memorySet(lockKey, token, ttlSeconds);
        return async () => {
            this.memory.delete(lockKey);
        };
    }

    async ping(): Promise<boolean> {
        if (!this.client) return false;
        try {
            return (await this.client.ping()) === 'PONG';
        } catch {
            return false;
        }
    }

    async onModuleDestroy() {
        await this.client?.quit().catch(() => undefined);
    }

    private memoryGet(key: string): string | null {
        const entry = this.memory.get(key);
        if (!entry) return null;
        if (entry.expiresAt && entry.expiresAt < Date.now()) {
            this.memory.delete(key);
            return null;
        }
        return entry.value;
    }

    private memorySet(key: string, value: string, ttlSeconds?: number) {
        if (this.memory.size >= RedisService.MEMORY_MAX_KEYS) {
            const oldest = this.memory.keys().next().value;
            if (oldest) this.memory.delete(oldest);
        }
        this.memory.set(key, { value, expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : null });
    }
}
