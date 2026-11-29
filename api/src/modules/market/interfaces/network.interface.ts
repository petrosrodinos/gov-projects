/** Relationship signals for a flow or edge. A null value means the source data did not record it. */
export interface NetworkSignals {
    /** Share of the buyer's (or the flow's) spend that goes to this supplier. */
    concentration: number | null;
    /** Share of contracts with exactly one bid, among contracts that report the bid count. */
    single_bid: number | null;
    /** Share of contracts awarded by direct or negotiated procedure. */
    direct_award: number | null;
    /** Signed value over the estimated value, minus 1, among contracts that report an estimate. */
    over_estimate: number | null;
    /** Paid amount over contracted value. */
    paid_ratio: number | null;
}

/** Amount per time bucket: [index into `periods`, amount]. Only non-empty buckets are listed. */
export type NetworkTimeline = [number, number][];

export interface NetworkSummary {
    value: number;
    contracts: number;
    buyers: number;
    suppliers: number;
    single_bid: number | null;
    direct_award: number | null;
    sampled: boolean;
}

export type NetworkFlowNodeKind = 'authority_type' | 'cpv' | 'supplier' | 'other';

export interface NetworkFlowNode {
    id: string;
    label: string;
    kind: NetworkFlowNodeKind;
    column: 0 | 1 | 2;
    total: number;
    /** Filter value for this node: authority type string, CPV division or supplier id. */
    key: string | null;
    is_competitor: boolean;
    is_self: boolean;
}

export interface NetworkFlowLink {
    source: string;
    target: string;
    value: number;
    contracts: number;
    signals: NetworkSignals;
    timeline: NetworkTimeline;
}

export interface NetworkFlowResponse {
    periods: string[];
    nodes: NetworkFlowNode[];
    links: NetworkFlowLink[];
}

export interface NetworkNode {
    id: string;
    kind: 'authority' | 'supplier';
    name: string;
    region_code: string | null;
    authority_type: string | null;
    total: number;
    contracts: number;
    is_competitor: boolean;
    is_self: boolean;
    timeline: NetworkTimeline;
    /** Relationships view: 0 focus, 1 direct partner, 2 partner of an expanded node. */
    depth?: number;
    /** Ecosystems view: index into `clusters`, or null when the node is not in a named group. */
    cluster?: number | null;
}

export interface NetworkEdge {
    /** Authority id. */
    source: string;
    /** Supplier id. */
    target: string;
    value: number;
    contracts: number;
    signals: NetworkSignals;
    timeline: NetworkTimeline;
}

export interface NetworkEgoResponse {
    periods: string[];
    focus: string | null;
    nodes: NetworkNode[];
    edges: NetworkEdge[];
}

export interface NetworkCluster {
    index: number;
    label: string;
    cpv_division: string | null;
    region_code: string | null;
    buyers: number;
    suppliers: number;
    internal_value: number;
    /** Share of the group's buyer spend that goes to suppliers inside the group. */
    inside_share: number;
}

export interface NetworkEcosystemsResponse {
    periods: string[];
    nodes: NetworkNode[];
    edges: NetworkEdge[];
    clusters: NetworkCluster[];
}

export interface NetworkPartner {
    id: string;
    kind: 'authority' | 'supplier';
    name: string;
    value: number;
    share: number;
    contracts: number;
    is_competitor: boolean;
    is_self: boolean;
}

export interface NetworkNodeDetail {
    node: NetworkNode;
    stats: { partners: number; top_share: number | null } & Omit<NetworkSignals, 'concentration'>;
    partners: NetworkPartner[];
}

export interface NetworkInsightsResponse {
    summary: NetworkSummary;
    open_buyers: { authority: { id: string; name: string }; value: number; contracts: number; top_share: number; single_bid: number | null }[];
    concentrated: { authority: { id: string; name: string }; supplier: { id: string; name: string; is_competitor: boolean }; share: number; value: number; contracts: number }[];
}
