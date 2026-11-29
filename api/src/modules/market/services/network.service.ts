import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { RedisService } from '@/core/databases/redis/redis.service';
import { getRegion, toRegionCode } from '@/shared/config/geography/nuts-regions';
import { stableHash } from '@/shared/utils/text/hash.utils';
import { cpvPrefix } from '@/shared/utils/text/text.utils';
import type { NetworkEgoQueryType, NetworkNodeQueryType, NetworkQueryType } from '../dto/market-query.schema';
import type {
    NetworkCluster,
    NetworkEcosystemsResponse,
    NetworkEdge,
    NetworkEgoResponse,
    NetworkFlowLink,
    NetworkFlowNode,
    NetworkFlowResponse,
    NetworkInsightsResponse,
    NetworkNode,
    NetworkNodeDetail,
} from '../interfaces/network.interface';
import { addContract, addPayment, buildPeriods, detectCommunities, newAcc, signalsOf, timelineOf, type Acc, type ContractFact, type PaymentFact } from '../utils/network.utils';
import { MarketScopeService } from './market-scope.service';

const CACHE_TTL = 3600;
const SAMPLE = 60_000;
const DAY_MS = 86_400_000;
/** Ecosystems beyond this many are left unnamed (grey) so the colour key stays readable. */
const MAX_CLUSTERS = 12;
const COMPETITORS = 10;
const NONE = '__none';
const OTHER = '__other';
const ID_CHUNK = 10_000;

interface Facts {
    contracts: ContractFact[];
    payments: PaymentFact[];
    sampled: boolean;
}

interface Pair {
    a: string;
    s: string;
    acc: Acc;
    /** Amount per CPV division, used to name ecosystems. */
    divs: Map<string, number>;
}

interface Dataset {
    facts: Facts;
    periods: string[];
    indexOf: (ms: number | null) => number | null;
    pairs: Map<string, Pair>;
    nodes: Map<string, Acc>;
    authorities: Set<string>;
    /** Partners per node, largest flow first (only pairs with a positive amount). */
    adj: Map<string, Pair[]>;
    competitors: Set<string>;
    self: Set<string>;
}

interface EntityInfo {
    kind: 'authority' | 'supplier';
    name: string;
    region_code: string | null;
    authority_type: string | null;
}

/**
 * Market network (spec §22 extension): how money moves between contracting authorities and
 * suppliers. Builds the money-flow Sankey, the relationship (ego) graph, ecosystem clusters and
 * relationship signals from signed contracts and payments in the analytics scope.
 * Consortium contracts are split equally between their members so totals are not double counted.
 */
@Injectable()
export class NetworkService {
    private readonly inflight = new Map<string, Promise<Facts>>();

    constructor(
        private readonly prisma: PrismaService,
        private readonly redis: RedisService,
        private readonly scope: MarketScopeService,
    ) {}

    // ───────────────────────────── public views ─────────────────────────────

    async flow(orgId: string, q: NetworkQueryType): Promise<NetworkFlowResponse> {
        return this.redis.remember(`network-v2-flow:${orgId}:${stableHash(q)}`, CACHE_TTL, async () => {
            const ds = await this.dataset(orgId, q);
            const { contracts, payments } = ds.facts;
            const typeKey = (t: string | null) => t ?? NONE;
            const divKey = (c: string | null) => c?.slice(0, 2) ?? NONE;

            const bump = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v);
            // Every buyer type and CPV division gets its own node. Suppliers too, unless `top` keeps only
            // the largest ones; the rest are then pooled in "Other suppliers" so totals stay complete.
            const keep = this.largestIds(ds, q.top);
            const tNode = (t: string | null) => `t:${typeKey(t)}`;
            const cNode = (c: string | null) => `c:${divKey(c)}`;
            const sNode = (s: string) => `s:${!keep || keep.has(s) ? s : OTHER}`;

            const links = new Map<string, { source: string; target: string; acc: Acc; bySup: Map<string, number> }>();
            const link = (source: string, target: string) => {
                const k = `${source}>${target}`;
                let l = links.get(k);
                if (!l) links.set(k, (l = { source, target, acc: newAcc(), bySup: new Map() }));
                return l;
            };
            contracts.forEach((f) => {
                if (!f.a || !f.s.length) return;
                const share = 1 / f.s.length;
                const per = q.measure === 'value' ? ds.indexOf(f.d) : null;
                const tn = tNode(f.t);
                const cn = cNode(f.c);
                f.s.forEach((s) => {
                    for (const l of [link(tn, cn), link(cn, sNode(s))]) {
                        addContract(l.acc, f, share, q.measure, per, share);
                        if (q.measure === 'value') bump(l.bySup, s, f.v * share);
                    }
                });
            });
            payments.forEach((p) => {
                if (!p.a || !p.s) return;
                const per = q.measure === 'paid' ? ds.indexOf(p.d) : null;
                const tn = tNode(p.t);
                const cn = cNode(p.c);
                for (const l of [link(tn, cn), link(cn, sNode(p.s))]) {
                    addPayment(l.acc, p, q.measure, per);
                    if (q.measure === 'paid') bump(l.bySup, p.s, p.v);
                }
            });

            const kept = [...links.values()].filter((l) => l.acc.amt > 0);
            const catTotals = new Map<string, number>();
            kept.filter((l) => l.source.startsWith('c:')).forEach((l) => bump(catTotals, l.source, l.acc.amt));
            const flowLinks: NetworkFlowLink[] = kept.map((l) => {
                const maxSup = Math.max(...l.bySup.values(), 0);
                const catTotal = catTotals.get(l.source) ?? l.acc.amt;
                const concentration = l.source.startsWith('t:') ? maxSup / l.acc.amt : l.acc.amt / catTotal;
                return { source: l.source, target: l.target, value: Math.round(l.acc.amt), contracts: Math.round(l.acc.contracts), signals: signalsOf(l.acc, concentration), timeline: timelineOf(l.acc) };
            });

            const nodeTotals = new Map<string, number>();
            flowLinks.forEach((l) => {
                if (l.source.startsWith('t:')) bump(nodeTotals, l.source, l.value);
                bump(nodeTotals, l.target, l.value);
            });
            const divisions = [...nodeTotals.keys()].filter((id) => id.startsWith('c:') && !id.endsWith(NONE)).map((id) => id.slice(2));
            const supplierIds = [...nodeTotals.keys()].filter((id) => id.startsWith('s:') && !id.endsWith(OTHER)).map((id) => id.slice(2));
            const [labels, supplierName] = await Promise.all([this.scope.cpvLabels(divisions), this.names(supplierIds, 'supplier')]);

            const nodes: NetworkFlowNode[] = [...nodeTotals].map(([id, total]) => {
                const [prefix, key] = [id.slice(0, 1), id.slice(2)];
                const base = { id, total, is_competitor: false, is_self: false };
                if (prefix === 't') {
                    if (key === NONE) return { ...base, label: 'Unclassified buyers', kind: 'other', column: 0, key: null };
                    return { ...base, label: key, kind: 'authority_type', column: 0, key };
                }
                if (prefix === 'c') {
                    if (key === NONE) return { ...base, label: 'No CPV recorded', kind: 'other', column: 1, key: null };
                    return { ...base, label: `${key} · ${labels.get(key)?.label ?? `CPV ${key}`}`, kind: 'cpv', column: 1, key };
                }
                if (key === OTHER) return { ...base, label: 'Other suppliers', kind: 'other', column: 2, key: null };
                return { ...base, label: supplierName.get(key)!, kind: 'supplier', column: 2, key, is_competitor: ds.competitors.has(key), is_self: ds.self.has(key) };
            });

            return { periods: ds.periods, nodes, links: flowLinks };
        });
    }

    async ego(orgId: string, q: NetworkEgoQueryType): Promise<NetworkEgoResponse> {
        return this.redis.remember(`network-v2-ego:${orgId}:${stableHash(q)}`, CACHE_TTL, async () => {
            const ds = await this.dataset(orgId, q);
            const focus = q.focus && (ds.adj.get(q.focus)?.length ?? 0) > 0 ? q.focus : this.largest(ds, (id) => ds.authorities.has(id));
            if (!focus) return { periods: ds.periods, focus: null, nodes: [], edges: [] };

            const depth = new Map<string, number>([[focus, 0]]);
            const other = (p: Pair, id: string) => (p.a === id ? p.s : p.a);
            // `top` limits each node's partners to its N largest.
            const partners = (id: string) => (ds.adj.get(id) ?? []).slice(0, q.top ?? Infinity);
            partners(focus).forEach((p) => depth.set(other(p, focus), 1));
            const expanded = (q.expand ?? []).filter((id) => depth.has(id) && id !== focus);
            expanded.forEach((id) =>
                partners(id).forEach((p) => {
                    const o = other(p, id);
                    if (!depth.has(o)) depth.set(o, 2);
                }),
            );
            const seen = new Set<string>();
            const pairs: Pair[] = [];
            for (const id of [focus, ...expanded]) {
                for (const p of partners(id)) {
                    const k = `${p.a}|${p.s}`;
                    if (!depth.has(other(p, id)) || seen.has(k)) continue;
                    seen.add(k);
                    pairs.push(p);
                }
            }
            const info = await this.entities([...depth.keys()]);
            const nodes = [...depth].map(([id, d]) => ({ ...this.toNode(ds, id, info), depth: d }));
            return { periods: ds.periods, focus, nodes, edges: pairs.map((p) => this.toEdge(ds, p)) };
        });
    }

    async ecosystems(orgId: string, q: NetworkQueryType): Promise<NetworkEcosystemsResponse> {
        return this.redis.remember(`network-v2-eco:${orgId}:${stableHash(q)}`, CACHE_TTL, async () => {
            const ds = await this.dataset(orgId, q);
            // Every buyer and supplier with money in scope (or the N largest of each with `top`);
            // nodes without a relationship never appear.
            const keep = this.largestIds(ds, q.top);
            const pairs = [...ds.pairs.values()].filter((p) => p.acc.amt > 0 && (!keep || (keep.has(p.a) && keep.has(p.s)))).sort((x, y) => y.acc.amt - x.acc.amt);
            const nodeIds = [...new Set(pairs.flatMap((p) => [p.a, p.s]))];
            if (!nodeIds.length) return { periods: ds.periods, nodes: [], edges: [], clusters: [] };

            const group = detectCommunities(nodeIds, pairs.map((p) => ({ a: p.a, b: p.s, w: Math.sqrt(p.acc.amt) })));
            const info = await this.entities(nodeIds);
            const members = new Map<number, string[]>();
            group.forEach((g, id) => {
                const list = members.get(g);
                if (list) list.push(id);
                else members.set(g, [id]);
            });

            const named = [...members].filter(([, m]) => m.length >= 3).sort((x, y) => x[0] - y[0]).slice(0, MAX_CLUSTERS);
            const divisionsNeeded = new Set<string>();
            const drafts = named.map(([g, m], index) => {
                const set = new Set(m);
                const divs = new Map<string, number>();
                const regions = new Map<string, number>();
                let internal = 0;
                ds.pairs.forEach((p) => {
                    if (!set.has(p.a) || !set.has(p.s)) return;
                    internal += p.acc.amt;
                    p.divs.forEach((v, d) => divs.set(d, (divs.get(d) ?? 0) + v));
                });
                const buyers = m.filter((id) => ds.authorities.has(id));
                const buyerSpend = buyers.reduce((s, id) => s + (ds.nodes.get(id)?.amt ?? 0), 0);
                buyers.forEach((id) => {
                    const r = info.get(id)?.region_code;
                    if (r) regions.set(r, (regions.get(r) ?? 0) + (ds.nodes.get(id)?.amt ?? 0));
                });
                const topDiv = [...divs].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
                const topRegion = [...regions].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
                if (topDiv) divisionsNeeded.add(topDiv);
                return { g, index, buyers: buyers.length, suppliers: m.length - buyers.length, internal, inside: buyerSpend ? internal / buyerSpend : 0, topDiv, topRegion };
            });
            const labels = await this.scope.cpvLabels([...divisionsNeeded]);
            const clusterOf = new Map(drafts.map((d) => [d.g, d.index]));
            const clusters: NetworkCluster[] = drafts.map((d) => ({
                index: d.index,
                label: [d.topDiv ? (labels.get(d.topDiv)?.label ?? `CPV ${d.topDiv}`) : 'Mixed categories', d.topRegion ? (getRegion(d.topRegion)?.name_en ?? d.topRegion) : 'Several regions'].join(' · '),
                cpv_division: d.topDiv,
                region_code: d.topRegion,
                buyers: d.buyers,
                suppliers: d.suppliers,
                internal_value: Math.round(d.internal),
                inside_share: Math.round(d.inside * 10_000) / 10_000,
            }));

            const nodes = nodeIds.map((id) => ({ ...this.toNode(ds, id, info), cluster: clusterOf.get(group.get(id)!) ?? null }));
            return { periods: ds.periods, nodes, edges: pairs.map((p) => this.toEdge(ds, p)), clusters };
        });
    }

    async node(orgId: string, q: NetworkNodeQueryType): Promise<NetworkNodeDetail> {
        const detail = await this.redis.remember(`network-v2-node:${orgId}:${stableHash(q)}`, CACHE_TTL, async (): Promise<NetworkNodeDetail | null> => {
            const { id, ...rest } = q;
            const ds = await this.dataset(orgId, rest);
            const partners = ds.adj.get(id) ?? [];
            const acc = ds.nodes.get(id);
            const top = partners.slice(0, 8);
            const info = await this.entities([id, ...top.map((p) => (p.a === id ? p.s : p.a))]);
            if (!info.has(id)) return null;
            const node = this.toNode(ds, id, info);
            const signals = signalsOf(acc ?? newAcc(), null);
            return {
                node,
                stats: {
                    partners: partners.length,
                    top_share: acc && acc.amt > 0 && partners[0] ? Math.round((partners[0].acc.amt / acc.amt) * 10_000) / 10_000 : null,
                    single_bid: signals.single_bid,
                    direct_award: signals.direct_award,
                    over_estimate: signals.over_estimate,
                    paid_ratio: signals.paid_ratio,
                },
                partners: top.map((p) => {
                    const pid = p.a === id ? p.s : p.a;
                    const e = info.get(pid);
                    return {
                        id: pid,
                        kind: e?.kind ?? (ds.authorities.has(pid) ? 'authority' : 'supplier'),
                        name: e?.name ?? 'Name unavailable',
                        value: Math.round(p.acc.amt),
                        share: acc && acc.amt > 0 ? Math.round((p.acc.amt / acc.amt) * 10_000) / 10_000 : 0,
                        contracts: p.acc.contracts,
                        is_competitor: ds.competitors.has(pid),
                        is_self: ds.self.has(pid),
                    };
                }),
            };
        });
        if (!detail) throw new NotFoundException('Buyer or supplier not found');
        return detail;
    }

    async insights(orgId: string, q: NetworkQueryType): Promise<NetworkInsightsResponse> {
        return this.redis.remember(`network-v2-insights:${orgId}:${stableHash(q)}`, CACHE_TTL, async () => {
            const ds = await this.dataset(orgId, q);
            const totals = newAcc();
            ds.facts.contracts.forEach((f) => f.a && f.s.length && addContract(totals, f, 1, 'value', null));
            const live = (id: string) => (ds.nodes.get(id)?.amt ?? 0) > 0;
            const buyerIds = [...ds.authorities].filter(live);
            const supplierCount = [...ds.nodes.keys()].filter((id) => !ds.authorities.has(id) && live(id)).length;
            const summarySignals = signalsOf(totals, null);

            const open = buyerIds
                .map((id) => {
                    const acc = ds.nodes.get(id)!;
                    const partners = ds.adj.get(id) ?? [];
                    return { id, acc, top: partners[0] ? partners[0].acc.amt / acc.amt : 1, single: signalsOf(acc, null).single_bid };
                })
                .filter((b) => b.acc.contracts >= 5 && b.top < 0.3 && (b.single == null || b.single < 0.3))
                .sort((x, y) => y.acc.amt - x.acc.amt)
                .slice(0, 6);
            const concentrated = [...ds.pairs.values()]
                .filter((p) => p.acc.amt > 0 && p.acc.contracts >= 4 && p.acc.amt / (ds.nodes.get(p.a)?.amt || Infinity) > 0.5)
                .sort((x, y) => y.acc.amt - x.acc.amt)
                .slice(0, 6);
            const info = await this.entities([...open.map((b) => b.id), ...concentrated.flatMap((p) => [p.a, p.s])]);
            const name = (id: string) => info.get(id)?.name ?? 'Name unavailable';

            return {
                summary: {
                    value: Math.round(buyerIds.reduce((s, id) => s + ds.nodes.get(id)!.amt, 0)),
                    contracts: totals.contracts,
                    buyers: buyerIds.length,
                    suppliers: supplierCount,
                    single_bid: summarySignals.single_bid,
                    direct_award: summarySignals.direct_award,
                    sampled: ds.facts.sampled,
                },
                open_buyers: open.map((b) => ({ authority: { id: b.id, name: name(b.id) }, value: Math.round(b.acc.amt), contracts: b.acc.contracts, top_share: Math.round(b.top * 10_000) / 10_000, single_bid: b.single })),
                concentrated: concentrated.map((p) => ({
                    authority: { id: p.a, name: name(p.a) },
                    supplier: { id: p.s, name: name(p.s), is_competitor: ds.competitors.has(p.s) },
                    share: Math.round((p.acc.amt / ds.nodes.get(p.a)!.amt) * 10_000) / 10_000,
                    value: Math.round(p.acc.amt),
                    contracts: p.acc.contracts,
                })),
            };
        });
    }

    // ───────────────────────────── data assembly ─────────────────────────────

    /**
     * Contracts and payments in scope, cached as compact rows. The page fires several network
     * requests at once (summary + view); on a cold cache they share one load instead of each
     * reading the same rows from the database.
     */
    private facts(orgId: string, q: NetworkQueryType): Promise<Facts> {
        const key = `network-v2-facts:${orgId}:${stableHash({ m: q.months, p: q.project_id, c: q.cpv, r: q.region, t: q.authority_type, v: q.min_value })}`;
        const running = this.inflight.get(key);
        if (running) return running;
        const load = this.loadFacts(key, orgId, q).finally(() => this.inflight.delete(key));
        this.inflight.set(key, load);
        return load;
    }

    private async loadFacts(key: string, orgId: string, q: NetworkQueryType): Promise<Facts> {
        return this.redis.remember(key, CACHE_TTL, async () => {
            const scope = await this.scope.resolve(orgId, q);
            const since = q.months > 0 ? new Date(Date.now() - q.months * 30 * DAY_MS) : undefined;
            const authority = q.authority_type ? { authority: { authority_type: q.authority_type } } : {};
            const [contractWhere, paymentWhere] = await Promise.all([
                this.scope.contractWhere(scope, { contract_value: { gt: 0, ...(q.min_value && { gte: q.min_value }) }, ...(since && { signed_date: { gte: since } }), ...authority }),
                // Payments are not filtered by contract value: most payments are not linked to a contract.
                this.scope.paymentWhere(scope, { amount: { gt: 0 }, supplier_id: { not: null }, ...(since && { payment_date: { gte: since } }), ...authority }),
            ]);
            const [contracts, payments] = await Promise.all([
                this.prisma.contract.findMany({
                    where: contractWhere,
                    select: { contract_value: true, estimated_value: true, signed_date: true, bids_submitted: true, procedure_type: true, cpv_codes: true, authority_id: true, authority: { select: { authority_type: true } }, suppliers: { select: { supplier_id: true } } },
                    orderBy: { signed_date: 'desc' },
                    take: SAMPLE,
                }),
                this.prisma.payment.findMany({
                    where: paymentWhere,
                    select: { amount: true, payment_date: true, authority_id: true, supplier_id: true, cpv_codes: true, authority: { select: { authority_type: true } } },
                    orderBy: { payment_date: 'desc' },
                    take: SAMPLE,
                }),
            ]);
            const main = (codes: string[]) => (codes[0] ? (codes[0].split('-')[0] ?? '').slice(0, 5) || null : null);
            // Buyers and suppliers without a name are left out (their links are dropped; a consortium
            // contract is split among its named members only).
            const authorityIds = new Set<string>();
            const supplierIds = new Set<string>();
            contracts.forEach((c) => {
                if (c.authority_id) authorityIds.add(c.authority_id);
                c.suppliers.forEach((s) => supplierIds.add(s.supplier_id));
            });
            payments.forEach((p) => {
                if (p.authority_id) authorityIds.add(p.authority_id);
                if (p.supplier_id) supplierIds.add(p.supplier_id);
            });
            const [namedAuthorities, namedSuppliers] = await Promise.all([this.names([...authorityIds], 'authority'), this.names([...supplierIds], 'supplier')]);
            const buyer = (id: string | null) => (id && namedAuthorities.has(id) ? id : null);
            return {
                contracts: contracts.map((c) => ({
                    a: buyer(c.authority_id),
                    s: c.suppliers.map((s) => s.supplier_id).filter((id) => namedSuppliers.has(id)),
                    v: c.contract_value!,
                    e: c.estimated_value,
                    d: c.signed_date?.getTime() ?? null,
                    b: c.bids_submitted,
                    p: c.procedure_type,
                    c: main(c.cpv_codes),
                    t: c.authority?.authority_type ?? null,
                })),
                payments: payments.map((p) => ({ a: buyer(p.authority_id), s: p.supplier_id && namedSuppliers.has(p.supplier_id) ? p.supplier_id : null, v: p.amount!, d: p.payment_date?.getTime() ?? null, c: main(p.cpv_codes), t: p.authority?.authority_type ?? null })),
                sampled: contracts.length >= SAMPLE || payments.length >= SAMPLE,
            };
        });
    }

    /** The organization's own supplier record(s) and its CPV interests, for "your company" and competitor flags. */
    private async identity(orgId: string): Promise<{ self: string[]; cpvPrefixes: string[] }> {
        return this.redis.remember(`network-v2-identity:${orgId}`, CACHE_TTL, async () => {
            const org = await this.prisma.organization.findUnique({ where: { id: orgId }, select: { vat_number: true, cpv_codes: true } });
            const vat = (org?.vat_number ?? '').replace(/\D/g, '');
            const self = vat.length >= 8 ? await this.prisma.supplier.findMany({ where: { vat_number: { endsWith: vat } }, select: { id: true } }) : [];
            const cpvPrefixes = [...new Set((org?.cpv_codes ?? []).map((c) => cpvPrefix(c).slice(0, 5)).filter((p) => p.length >= 2))];
            return { self: self.map((s) => s.id), cpvPrefixes };
        });
    }

    private async dataset(orgId: string, q: NetworkQueryType): Promise<Dataset> {
        const [facts, identity] = await Promise.all([this.facts(orgId, q), this.identity(orgId)]);
        const monthly = q.months > 0 && q.months <= 36;
        const { periods, indexOf } = buildPeriods(q.measure === 'paid' ? facts.payments.map((p) => p.d) : facts.contracts.map((c) => c.d), monthly);
        const pairs = new Map<string, Pair>();
        const nodes = new Map<string, Acc>();
        const authorities = new Set<string>();
        const node = (id: string) => {
            let acc = nodes.get(id);
            if (!acc) nodes.set(id, (acc = newAcc()));
            return acc;
        };
        const pair = (a: string, s: string) => {
            const k = `${a}|${s}`;
            let p = pairs.get(k);
            if (!p) pairs.set(k, (p = { a, s, acc: newAcc(), divs: new Map() }));
            return p;
        };

        facts.contracts.forEach((f) => {
            if (!f.a || !f.s.length) return;
            authorities.add(f.a);
            const per = q.measure === 'value' ? indexOf(f.d) : null;
            const share = 1 / f.s.length;
            addContract(node(f.a), f, 1, q.measure, per);
            f.s.forEach((s) => {
                addContract(node(s), f, share, q.measure, per);
                const p = pair(f.a!, s);
                addContract(p.acc, f, share, q.measure, per);
                if (q.measure === 'value' && f.c) p.divs.set(f.c.slice(0, 2), (p.divs.get(f.c.slice(0, 2)) ?? 0) + f.v * share);
            });
        });
        facts.payments.forEach((f) => {
            if (!f.a || !f.s) return;
            authorities.add(f.a);
            const per = q.measure === 'paid' ? indexOf(f.d) : null;
            addPayment(node(f.a), f, q.measure, per);
            addPayment(node(f.s), f, q.measure, per);
            const p = pair(f.a, f.s);
            addPayment(p.acc, f, q.measure, per);
            if (q.measure === 'paid' && f.c) p.divs.set(f.c.slice(0, 2), (p.divs.get(f.c.slice(0, 2)) ?? 0) + f.v);
        });

        const adj = new Map<string, Pair[]>();
        pairs.forEach((p) => {
            if (p.acc.amt <= 0) return;
            for (const id of [p.a, p.s]) {
                const list = adj.get(id);
                if (list) list.push(p);
                else adj.set(id, [p]);
            }
        });
        adj.forEach((list) => list.sort((x, y) => y.acc.amt - x.acc.amt));

        const self = new Set(identity.self);
        const competitorCounts = new Map<string, number>();
        if (identity.cpvPrefixes.length) {
            facts.contracts.forEach((f) => {
                if (!f.c || !identity.cpvPrefixes.some((p) => f.c!.startsWith(p) || p.startsWith(f.c!))) return;
                f.s.forEach((s) => !self.has(s) && competitorCounts.set(s, (competitorCounts.get(s) ?? 0) + 1));
            });
        }
        const competitors = new Set([...competitorCounts].sort((x, y) => y[1] - x[1]).slice(0, COMPETITORS).map(([id]) => id));

        return { facts, periods, indexOf, pairs, nodes, authorities, adj, competitors, self };
    }

    /** The N largest buyers plus the N largest suppliers by amount, or null when `top` is not set. */
    private largestIds(ds: Dataset, top: number | undefined): Set<string> | null {
        if (!top) return null;
        const ids = [...ds.nodes.keys()].filter((id) => ds.nodes.get(id)!.amt > 0);
        const byAmt = (x: string, y: string) => ds.nodes.get(y)!.amt - ds.nodes.get(x)!.amt;
        return new Set([...ids.filter((id) => ds.authorities.has(id)).sort(byAmt).slice(0, top), ...ids.filter((id) => !ds.authorities.has(id)).sort(byAmt).slice(0, top)]);
    }

    private largest(ds: Dataset, filter: (id: string) => boolean): string | null {
        let best: string | null = null;
        let max = 0;
        ds.nodes.forEach((acc, id) => {
            if (filter(id) && acc.amt > max) {
                max = acc.amt;
                best = id;
            }
        });
        return best;
    }

    /** Splits large id lists so a single IN (...) stays well under Postgres' parameter limit. */
    private chunks(ids: string[]): string[][] {
        const out: string[][] = [];
        for (let i = 0; i < ids.length; i += ID_CHUNK) out.push(ids.slice(i, i + ID_CHUNK));
        return out;
    }

    /** id → name for buyers or suppliers that have a non-blank name. */
    private async names(ids: string[], kind: 'authority' | 'supplier'): Promise<Map<string, string>> {
        const map = new Map<string, string>();
        for (const chunk of this.chunks([...new Set(ids)])) {
            const rows = kind === 'authority' ? await this.prisma.authority.findMany({ where: { id: { in: chunk } }, select: { id: true, name: true } }) : await this.prisma.supplier.findMany({ where: { id: { in: chunk } }, select: { id: true, name: true } });
            rows.forEach((r) => r.name?.trim() && map.set(r.id, r.name.trim()));
        }
        return map;
    }

    private async entities(ids: string[]): Promise<Map<string, EntityInfo>> {
        const map = new Map<string, EntityInfo>();
        for (const chunk of this.chunks([...new Set(ids)])) {
            const [authorities, suppliers] = await Promise.all([
                this.prisma.authority.findMany({ where: { id: { in: chunk } }, select: { id: true, name: true, region_code: true, authority_type: true } }),
                this.prisma.supplier.findMany({ where: { id: { in: chunk } }, select: { id: true, name: true, nuts_code: true } }),
            ]);
            authorities.forEach((a) => map.set(a.id, { kind: 'authority', name: a.name.trim(), region_code: a.region_code, authority_type: a.authority_type }));
            suppliers.forEach((s) => map.set(s.id, { kind: 'supplier', name: s.name.trim(), region_code: toRegionCode(s.nuts_code), authority_type: null }));
        }
        return map;
    }

    private toNode(ds: Dataset, id: string, info: Map<string, EntityInfo>): NetworkNode {
        const acc = ds.nodes.get(id) ?? newAcc();
        const e = info.get(id);
        return {
            id,
            kind: e?.kind ?? (ds.authorities.has(id) ? 'authority' : 'supplier'),
            name: e?.name ?? 'Name unavailable',
            region_code: e?.region_code ?? null,
            authority_type: e?.authority_type ?? null,
            total: Math.round(acc.amt),
            contracts: Math.round(acc.contracts),
            is_competitor: ds.competitors.has(id),
            is_self: ds.self.has(id),
            timeline: timelineOf(acc),
        };
    }

    private toEdge(ds: Dataset, p: Pair): NetworkEdge {
        const buyerTotal = ds.nodes.get(p.a)?.amt ?? 0;
        return {
            source: p.a,
            target: p.s,
            value: Math.round(p.acc.amt),
            contracts: p.acc.contracts,
            signals: signalsOf(p.acc, buyerTotal > 0 ? p.acc.amt / buyerTotal : null),
            timeline: timelineOf(p.acc),
        };
    }
}
