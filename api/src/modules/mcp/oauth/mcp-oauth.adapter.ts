import type { Adapter, AdapterPayload } from 'oidc-provider';
import type { RedisService } from '@/core/databases/redis/redis.service';

interface StoredPayload {
    payload: AdapterPayload;
    /** Epoch seconds when the record expires; kept so `consume` can preserve the TTL. */
    exp?: number;
}

/** Models whose records belong to a grant and must disappear when the grant is revoked. */
const GRANTABLE = new Set(['AccessToken', 'AuthorizationCode', 'RefreshToken', 'DeviceCode', 'BackchannelAuthenticationRequest']);

const key = (model: string, id: string) => `oidc:${model}:${id}`;
const grantKey = (grantId: string) => `oidc:grant:${grantId}`;
const sessionUidKey = (uid: string) => `oidc:session-uid:${uid}`;
/** Grants of one user, so every MCP client of that user can be disconnected at once. */
export const accountGrantsKey = (accountId: string) => `oidc:account-grants:${accountId}`;

const now = () => Math.floor(Date.now() / 1000);

/**
 * Index sets outlive every record they point to: a set holds short and long-lived tokens, so its
 * TTL must not follow the last token added (a 1h access token would drop a 30-day refresh token).
 */
const INDEX_TTL_SECONDS = 90 * 24 * 3600;

/**
 * oidc-provider storage adapter on top of RedisService (Redis, or the in-memory fallback when
 * Redis is not configured). Follows the reference Redis adapter of oidc-provider: one key per
 * record, plus a per-grant index so `revokeByGrantId` removes every token of a grant.
 */
export const createRedisAdapter = (redis: RedisService) =>
    class RedisOidcAdapter implements Adapter {
        constructor(readonly model: string) {}

        async upsert(id: string, payload: AdapterPayload, expiresIn: number): Promise<void> {
            const exp = expiresIn ? now() + expiresIn : undefined;
            await redis.set(key(this.model, id), { payload, exp } satisfies StoredPayload, expiresIn || undefined);

            if (GRANTABLE.has(this.model) && payload.grantId) await redis.addToSet(grantKey(payload.grantId), key(this.model, id), INDEX_TTL_SECONDS);
            if (this.model === 'Session' && payload.uid) await redis.set(sessionUidKey(payload.uid), id, expiresIn || undefined);
            if (this.model === 'Grant' && payload.accountId) await redis.addToSet(accountGrantsKey(payload.accountId), id, INDEX_TTL_SECONDS);
        }

        async find(id: string): Promise<AdapterPayload | undefined> {
            const stored = await redis.get<StoredPayload>(key(this.model, id));
            return stored?.payload ?? undefined;
        }

        async findByUid(uid: string): Promise<AdapterPayload | undefined> {
            const id = await redis.get<string>(sessionUidKey(uid));
            return id ? this.find(id) : undefined;
        }

        async findByUserCode(): Promise<AdapterPayload | undefined> {
            return undefined; // device flow is not enabled
        }

        async consume(id: string): Promise<void> {
            const stored = await redis.get<StoredPayload>(key(this.model, id));
            if (!stored) return;
            const ttl = stored.exp ? stored.exp - now() : undefined;
            if (ttl !== undefined && ttl <= 0) return;
            await redis.set(key(this.model, id), { ...stored, payload: { ...stored.payload, consumed: now() } }, ttl);
        }

        async destroy(id: string): Promise<void> {
            await redis.del(key(this.model, id));
        }

        async revokeByGrantId(grantId: string): Promise<void> {
            const keys = await redis.setMembers(grantKey(grantId));
            await redis.del(...keys, grantKey(grantId));
        }
    };
