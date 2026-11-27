import { createHash } from 'crypto';

export const stableStringify = (value: unknown): string => {
    if (value === null || value === undefined || typeof value !== 'object') return JSON.stringify(value ?? null);
    if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
    const obj = value as Record<string, unknown>;
    return `{${Object.keys(obj)
        .sort()
        .map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`)
        .join(',')}}`;
};

/** Stable SHA-256 over a JSON value with sorted keys (change detection). */
export const stableHash = (value: unknown): string => createHash('sha256').update(stableStringify(value)).digest('hex');

export const sha256 = (value: string | Buffer): string => createHash('sha256').update(value).digest('hex');
