import type { NetworkSignals, NetworkTimeline } from '../interfaces/network.interface';

/** Compact contract row kept in cache. Field names are short because thousands of rows are stored. */
export interface ContractFact {
    /** Authority id. */
    a: string | null;
    /** Supplier ids (consortium members share the value equally). */
    s: string[];
    /** Contract value excl. VAT. */
    v: number;
    /** Estimated value, when reported. */
    e: number | null;
    /** Signed date (epoch ms). */
    d: number | null;
    /** Bids submitted, when reported. */
    b: number | null;
    /** Procedure type. */
    p: string;
    /** Main CPV division (2 digits). */
    c: string | null;
    /** Authority type. */
    t: string | null;
}

export interface PaymentFact {
    a: string | null;
    s: string | null;
    v: number;
    d: number | null;
    c: string | null;
    t: string | null;
}

export type Measure = 'value' | 'paid';

const DIRECT_PROCEDURES = new Set(['DIRECT_AWARD', 'NEGOTIATED']);

/** Running totals for one flow, edge or node. */
export interface Acc {
    amt: number;
    value: number;
    contracts: number;
    bidKnown: number;
    single: number;
    direct: number;
    procKnown: number;
    estValue: number;
    est: number;
    paid: number;
    t: Map<number, number>;
}

export const newAcc = (): Acc => ({ amt: 0, value: 0, contracts: 0, bidKnown: 0, single: 0, direct: 0, procKnown: 0, estValue: 0, est: 0, paid: 0, t: new Map() });

/**
 * Adds one supplier's share of a contract. `share` is 1 / number of suppliers and splits the value.
 * `weight` is how much the contract counts towards contract/bid/procedure tallies: 1 for a
 * buyer–supplier pair (the pair did sign it), `share` where several suppliers of one contract
 * land in the same aggregate (so the contract is counted once).
 */
export const addContract = (acc: Acc, f: ContractFact, share: number, measure: Measure, period: number | null, weight = 1): void => {
    const v = f.v * share;
    acc.value += v;
    acc.contracts += weight;
    if (f.b != null) {
        acc.bidKnown += weight;
        if (f.b === 1) acc.single += weight;
    }
    if (f.p !== 'UNKNOWN') {
        acc.procKnown += weight;
        if (DIRECT_PROCEDURES.has(f.p)) acc.direct += weight;
    }
    if (f.e != null && f.e > 0) {
        acc.estValue += v;
        acc.est += f.e * share;
    }
    if (measure === 'value') {
        acc.amt += v;
        if (period != null) acc.t.set(period, (acc.t.get(period) ?? 0) + v);
    }
};

export const addPayment = (acc: Acc, p: PaymentFact, measure: Measure, period: number | null): void => {
    acc.paid += p.v;
    if (measure === 'paid') {
        acc.amt += p.v;
        if (period != null) acc.t.set(period, (acc.t.get(period) ?? 0) + p.v);
    }
};

export const mergeAcc = (into: Acc, from: Acc): void => {
    into.amt += from.amt;
    into.value += from.value;
    into.contracts += from.contracts;
    into.bidKnown += from.bidKnown;
    into.single += from.single;
    into.direct += from.direct;
    into.procKnown += from.procKnown;
    into.estValue += from.estValue;
    into.est += from.est;
    into.paid += from.paid;
    from.t.forEach((v, k) => into.t.set(k, (into.t.get(k) ?? 0) + v));
};

const ratio = (num: number, den: number, digits = 4): number | null => (den > 0 ? Math.round((num / den) * 10 ** digits) / 10 ** digits : null);

export const signalsOf = (acc: Acc, concentration: number | null): NetworkSignals => ({
    concentration: concentration == null ? null : Math.round(concentration * 10_000) / 10_000,
    single_bid: ratio(acc.single, acc.bidKnown),
    direct_award: ratio(acc.direct, acc.procKnown),
    over_estimate: acc.est > 0 ? ratio(acc.estValue - acc.est, acc.est) : null,
    paid_ratio: acc.value > 0 && acc.paid > 0 ? ratio(acc.paid, acc.value) : acc.value > 0 ? 0 : null,
});

export const timelineOf = (acc: Acc): NetworkTimeline =>
    [...acc.t.entries()].sort((x, y) => x[0] - y[0]).map(([k, v]) => [k, Math.round(v)]);

/** Monthly buckets for windows up to 3 years, quarterly beyond. */
export const periodKey = (ms: number, monthly: boolean): string => {
    const d = new Date(ms);
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    return monthly ? `${y}-${String(m + 1).padStart(2, '0')}` : `${y}-Q${Math.floor(m / 3) + 1}`;
};

/** Builds the sorted list of periods and a lookup from timestamp to period index. */
export const buildPeriods = (dates: (number | null)[], monthly: boolean): { periods: string[]; indexOf: (ms: number | null) => number | null } => {
    const keys = new Set<string>();
    dates.forEach((d) => {
        if (d != null) keys.add(periodKey(d, monthly));
    });
    const periods = [...keys].sort();
    const idx = new Map(periods.map((p, i) => [p, i]));
    return { periods, indexOf: (ms) => (ms == null ? null : (idx.get(periodKey(ms, monthly)) ?? null)) };
};

export interface WeightedEdge {
    a: string;
    b: string;
    w: number;
}

/**
 * Louvain community detection on a weighted undirected graph, followed by folding groups
 * smaller than `minSize` into the neighbour group they are most connected to (normalised by
 * that group's size, so one large group does not swallow everything). Returns group index
 * per node, with groups ordered by size (largest first).
 */
export const detectCommunities = (ids: string[], edges: WeightedEdge[], maxGroups = 8, minSize = 4): Map<string, number> => {
    const idx = new Map(ids.map((id, i) => [id, i]));
    let adj: Map<number, number>[] = ids.map(() => new Map());
    edges.forEach((e) => {
        const i = idx.get(e.a);
        const j = idx.get(e.b);
        if (i == null || j == null || i === j) return;
        adj[i].set(j, (adj[i].get(j) ?? 0) + e.w);
        adj[j].set(i, (adj[j].get(i) ?? 0) + e.w);
    });
    let member = ids.map((_, i) => i);
    for (let level = 0; level < 8; level++) {
        const n = adj.length;
        const k = adj.map((m) => [...m.values()].reduce((s, w) => s + w, 0));
        const m2 = k.reduce((s, w) => s + w, 0);
        if (!m2) break;
        const com = adj.map((_, i) => i);
        const tot = k.slice();
        let moved = true;
        let any = false;
        for (let pass = 0; moved && pass < 25; pass++) {
            moved = false;
            for (let i = 0; i < n; i++) {
                const ci = com[i];
                const wTo = new Map<number, number>();
                adj[i].forEach((w, j) => {
                    if (j !== i) wTo.set(com[j], (wTo.get(com[j]) ?? 0) + w);
                });
                tot[ci] -= k[i];
                let best = ci;
                let bestGain = (wTo.get(ci) ?? 0) - (tot[ci] * k[i]) / m2;
                wTo.forEach((w, c) => {
                    const gain = w - (tot[c] * k[i]) / m2;
                    if (gain > bestGain + 1e-9) {
                        best = c;
                        bestGain = gain;
                    }
                });
                tot[best] += k[i];
                if (best !== ci) {
                    com[i] = best;
                    moved = true;
                    any = true;
                }
            }
        }
        if (!any) break;
        const remap = new Map<number, number>();
        com.forEach((c) => {
            if (!remap.has(c)) remap.set(c, remap.size);
        });
        const next: Map<number, number>[] = [...remap.keys()].map(() => new Map());
        adj.forEach((m, i) =>
            m.forEach((w, j) => {
                const a = remap.get(com[i])!;
                const b = remap.get(com[j])!;
                next[a].set(b, (next[a].get(b) ?? 0) + w);
            }),
        );
        member = member.map((s) => remap.get(com[s])!);
        adj = next;
    }

    const label = new Map(ids.map((id, i) => [id, member[i]]));
    for (;;) {
        const size = new Map<number, number>();
        label.forEach((l) => size.set(l, (size.get(l) ?? 0) + 1));
        const groups = [...size].sort((x, y) => x[1] - y[1] || x[0] - y[0]);
        if (groups.length <= 1 || groups.length <= maxGroups || groups[0][1] >= minSize) break;
        const small = groups[0][0];
        const link = new Map<number, number>();
        edges.forEach((e) => {
            const la = label.get(e.a);
            const lb = label.get(e.b);
            if (la === small && lb != null && lb !== small) link.set(lb, (link.get(lb) ?? 0) + e.w);
            if (lb === small && la != null && la !== small) link.set(la, (link.get(la) ?? 0) + e.w);
        });
        const target = [...link].map(([l, w]) => [l, w / Math.sqrt(size.get(l)!)] as const).sort((x, y) => y[1] - x[1])[0]?.[0] ?? groups[1][0];
        label.forEach((l, id) => {
            if (l === small) label.set(id, target);
        });
    }

    const order = new Map<number, number>();
    const counts = new Map<number, number>();
    label.forEach((l) => counts.set(l, (counts.get(l) ?? 0) + 1));
    [...counts].sort((x, y) => y[1] - x[1] || x[0] - y[0]).forEach(([l], i) => order.set(l, i));
    return new Map([...label].map(([id, l]) => [id, order.get(l)!]));
};
