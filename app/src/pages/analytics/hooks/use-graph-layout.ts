import { useEffect, useMemo, useRef, useState } from "react";
import { layoutGraph, type LayoutEdge, type LayoutOptions, type Point } from "@/pages/analytics/utils/network-layout.utils";
import type { LayoutRequest, LayoutResponse } from "@/pages/analytics/utils/network-layout.worker";

/** Graphs up to this size are laid out on the main thread (fast enough, and no flicker). */
const SYNC_LIMIT = 250;

/**
 * Stable node positions for a network graph. Positions are cached per `cacheKey` (e.g. one per
 * focus node) so layers and the time-lapse never move nodes. Large graphs are laid out in a web
 * worker; `positions` is null while that runs.
 */
export const useGraphLayout = (cacheKey: string, ids: string[], edges: LayoutEdge[], opts: LayoutOptions) => {
  const caches = useRef(new Map<string, Map<string, Point>>());
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const worker = useRef<Worker | null>(null);
  const requestId = useRef(0);
  const [result, setResult] = useState<{ ids: string[]; positions: Map<string, Point> } | null>(null);
  const sync = ids.length <= SYNC_LIMIT;

  const cacheFor = (key: string) => {
    if (!caches.current.has(key)) caches.current.set(key, new Map());
    return caches.current.get(key)!;
  };

  const syncPositions = useMemo(() => (sync ? new Map(layoutGraph(ids, edges, cacheFor(cacheKey), optsRef.current)) : null), [sync, ids, edges, cacheKey]);

  useEffect(() => {
    if (sync) return;
    const id = ++requestId.current;
    const key = cacheKey;
    const done = (positions: Map<string, Point>) => {
      if (id !== requestId.current) return;
      caches.current.set(key, positions);
      setResult({ ids, positions });
    };
    // If the worker cannot start or crashes, lay out on the main thread rather than spin forever.
    const fallback = () => done(new Map(layoutGraph(ids, edges, cacheFor(key), optsRef.current)));
    try {
      worker.current ??= new Worker(new URL("../utils/network-layout.worker.ts", import.meta.url), { type: "module" });
    } catch {
      fallback();
      return;
    }
    worker.current.onmessage = (e: MessageEvent<LayoutResponse>) => e.data.id === id && done(new Map(e.data.positions));
    worker.current.onerror = (e) => {
      e.preventDefault();
      worker.current?.terminate();
      worker.current = null;
      fallback();
    };
    worker.current.postMessage({ id, ids, edges, cached: [...cacheFor(key)], opts: optsRef.current } satisfies LayoutRequest);
  }, [sync, ids, edges, cacheKey]);

  // Terminate on unmount and forget the instance, so a remount (React Strict Mode runs effects
  // twice in development) creates a fresh worker instead of posting to a terminated one.
  useEffect(
    () => () => {
      worker.current?.terminate();
      worker.current = null;
    },
    [],
  );

  const positions = sync ? syncPositions : result?.ids === ids ? result.positions : null;
  return { positions, pending: positions == null };
};
