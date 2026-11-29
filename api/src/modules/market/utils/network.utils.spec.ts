import { addContract, addPayment, buildPeriods, detectCommunities, newAcc, signalsOf, timelineOf, type ContractFact } from './network.utils';

const contract = (over: Partial<ContractFact> = {}): ContractFact => ({ a: 'a1', s: ['s1'], v: 1000, e: null, d: Date.UTC(2024, 0, 15), b: null, p: 'OPEN', c: '45233', t: 'ΟΤΑ', ...over });

describe('network accumulators', () => {
    it('splits consortium value and keeps unknown fields out of the ratios', () => {
        const acc = newAcc();
        addContract(acc, contract({ s: ['s1', 's2'], b: 1, e: 400 }), 0.5, 'value', 0);
        addContract(acc, contract({ b: null, p: 'UNKNOWN', e: null }), 1, 'value', 0);
        expect(acc.amt).toBe(1500);
        const sig = signalsOf(acc, 0.6);
        expect(sig.single_bid).toBe(1); // only the contract that reported bids counts
        expect(sig.direct_award).toBe(0); // UNKNOWN procedure excluded
        expect(sig.over_estimate).toBe(1.5); // 500 signed vs 200 estimated share
        expect(sig.concentration).toBe(0.6);
    });

    it('sizes by payments when the measure is paid', () => {
        const acc = newAcc();
        addContract(acc, contract(), 1, 'paid', 0);
        addPayment(acc, { a: 'a1', s: 's1', v: 250, d: Date.UTC(2024, 1, 1), c: '45', t: null }, 'paid', 1);
        expect(acc.amt).toBe(250);
        expect(signalsOf(acc, null).paid_ratio).toBe(0.25);
        expect(timelineOf(acc)).toEqual([[1, 250]]);
    });

    it('returns null signals when nothing was reported', () => {
        expect(signalsOf(newAcc(), null)).toEqual({ concentration: null, single_bid: null, direct_award: null, over_estimate: null, paid_ratio: null });
    });
});

describe('buildPeriods', () => {
    it('uses months for short windows and quarters otherwise', () => {
        const dates = [Date.UTC(2024, 0, 3), Date.UTC(2024, 4, 9), null];
        expect(buildPeriods(dates, true).periods).toEqual(['2024-01', '2024-05']);
        const q = buildPeriods(dates, false);
        expect(q.periods).toEqual(['2024-Q1', '2024-Q2']);
        expect(q.indexOf(Date.UTC(2024, 5, 30))).toBe(1);
        expect(q.indexOf(null)).toBeNull();
    });
});

describe('detectCommunities', () => {
    it('separates two dense groups joined by a weak link', () => {
        const groupA = ['a1', 'a2', 'a3', 's1', 's2'];
        const groupB = ['a4', 'a5', 'a6', 's3', 's4'];
        const edges = [
            ...['a1', 'a2', 'a3'].flatMap((a) => ['s1', 's2'].map((s) => ({ a, b: s, w: 10 }))),
            ...['a4', 'a5', 'a6'].flatMap((a) => ['s3', 's4'].map((s) => ({ a, b: s, w: 10 }))),
            { a: 'a3', b: 's3', w: 1 },
        ];
        const groups = detectCommunities([...groupA, ...groupB], edges);
        expect(new Set(groupA.map((id) => groups.get(id))).size).toBe(1);
        expect(new Set(groupB.map((id) => groups.get(id))).size).toBe(1);
        expect(groups.get('a1')).not.toBe(groups.get('a4'));
    });

    it('folds tiny groups into a neighbour', () => {
        const ids = Array.from({ length: 12 }, (_, i) => `n${i}`);
        const edges = ids.slice(1).map((id, i) => ({ a: ids[i], b: id, w: 1 }));
        const groups = detectCommunities(ids, edges, 2, 4);
        expect(new Set(groups.values()).size).toBeLessThanOrEqual(3);
    });
});
