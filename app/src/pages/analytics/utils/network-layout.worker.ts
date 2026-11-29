/// <reference lib="webworker" />
import { layoutGraph, type LayoutEdge, type LayoutOptions, type Point } from "./network-layout.utils";

export interface LayoutRequest {
  id: number;
  ids: string[];
  edges: LayoutEdge[];
  cached: [string, Point][];
  opts: LayoutOptions;
}

export interface LayoutResponse {
  id: number;
  positions: [string, Point][];
}

/** Runs the force layout off the main thread so large networks do not freeze the page. */
self.onmessage = (e: MessageEvent<LayoutRequest>) => {
  const { id, ids, edges, cached, opts } = e.data;
  const result = layoutGraph(ids, edges, new Map(cached), opts);
  (self as DedicatedWorkerGlobalScope).postMessage({ id, positions: [...result] } satisfies LayoutResponse);
};
