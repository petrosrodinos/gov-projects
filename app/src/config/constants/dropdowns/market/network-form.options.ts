import {
  NetworkMeasures,
  NetworkNodeColors,
  NetworkSignalKeys,
  NetworkViews,
  type NetworkMeasure,
  type NetworkNodeColor,
  type NetworkSignalKey,
  type NetworkView,
} from "@/features/analytics/interfaces/analytics.interfaces";

/** Market network views (one canvas, switched in place). */
export const NetworkViewOptions: { id: NetworkView; label: string; description: string }[] = [
  {
    id: NetworkViews.FLOW,
    label: "Money flow",
    description: "How money moves from buyer types, through CPV divisions, to suppliers. Click a buyer type or category to filter by it. Click a supplier to open its relationships.",
  },
  {
    id: NetworkViews.RELATIONSHIPS,
    label: "Relationships",
    description: "One buyer or supplier in the centre with its counterparties around it. Click a node for details. Double-click a node to show its own connections.",
  },
  {
    id: NetworkViews.ECOSYSTEMS,
    label: "Ecosystems",
    description: "The largest buyers and suppliers in scope, grouped into ecosystems that mostly trade with each other. Pick an ecosystem to isolate it.",
  },
];

/**
 * Line colour layers. `thresholds` split a signal into three bands (good / watch / high);
 * with `invert`, higher values are better (paid vs contracted).
 */
export const NetworkSignalOptions: { id: NetworkSignalKey; label: string; description: string; bands?: [string, string, string]; thresholds?: [number, number]; invert?: boolean }[] = [
  { id: NetworkSignalKeys.VOLUME, label: "Value only", description: "Lines show how much money moves. Pick a signal to colour them." },
  {
    id: NetworkSignalKeys.CONCENTRATION,
    label: "Supplier concentration",
    description: "Share of the buyer's spend that goes to this supplier.",
    bands: ["under 25%", "25–50%", "over 50%"],
    thresholds: [0.25, 0.5],
  },
  {
    id: NetworkSignalKeys.SINGLE_BID,
    label: "Single-bid contracts",
    description: "Share of contracts that received only one bid (where the bid count is reported).",
    bands: ["under 20%", "20–50%", "over 50%"],
    thresholds: [0.2, 0.5],
  },
  {
    id: NetworkSignalKeys.DIRECT_AWARD,
    label: "Direct awards",
    description: "Share awarded by direct or negotiated procedure, without an open call.",
    bands: ["under 20%", "20–50%", "over 50%"],
    thresholds: [0.2, 0.5],
  },
  {
    id: NetworkSignalKeys.OVER_ESTIMATE,
    label: "Value over estimate",
    description: "Signed value compared with the tender's estimated value (where an estimate is reported).",
    bands: ["under 3%", "3–10%", "over 10%"],
    thresholds: [0.03, 0.1],
  },
  {
    id: NetworkSignalKeys.PAID_RATIO,
    label: "Paid vs contracted",
    description: "Share of the contracted value that has been paid so far.",
    bands: ["90% or more", "50–90%", "under 50%"],
    thresholds: [0.9, 0.5],
    invert: true,
  },
];

export const getNetworkSignalOption = (id: NetworkSignalKey) => NetworkSignalOptions.find((o) => o.id === id) ?? NetworkSignalOptions[0];

export const NetworkMeasureOptions: { id: NetworkMeasure; label: string }[] = [
  { id: NetworkMeasures.VALUE, label: "Contracted value" },
  { id: NetworkMeasures.PAID, label: "Paid value" },
];

export const NetworkNodeColorOptions: { id: NetworkNodeColor; label: string }[] = [
  { id: NetworkNodeColors.ECOSYSTEM, label: "Ecosystem" },
  { id: NetworkNodeColors.KIND, label: "Buyer / supplier" },
];

/** Minimum contract value filter (value in EUR as string; "0" = any). */
export const NetworkMinValueOptions: { id: string; label: string }[] = [
  { id: "0", label: "Any value" },
  { id: "25000", label: "€25k and above" },
  { id: "100000", label: "€100k and above" },
  { id: "500000", label: "€500k and above" },
  { id: "1000000", label: "€1M and above" },
];

/** How many buyers and suppliers to show, largest first by value ("all" = everyone). */
export const NetworkTopOptions: { id: string; label: string }[] = [
  { id: "all", label: "All buyers & suppliers" },
  { id: "25", label: "Largest 25" },
  { id: "50", label: "Largest 50" },
  { id: "100", label: "Largest 100" },
  { id: "250", label: "Largest 250" },
  { id: "500", label: "Largest 500" },
];

export const NetworkNodeKindOptions: { id: "authority" | "supplier"; label: string; plural: string }[] = [
  { id: "authority", label: "Buyer", plural: "Buyers" },
  { id: "supplier", label: "Supplier", plural: "Suppliers" },
];

/** Signal names shown in node details and tooltips. */
export const NetworkStatLabels = {
  top_share_authority: "Top supplier's share",
  top_share_supplier: "Top buyer's share",
  single_bid: "Single-bid",
  direct_award: "Direct awards",
  over_estimate: "Over estimate",
  paid_ratio: "Paid so far",
} as const;
