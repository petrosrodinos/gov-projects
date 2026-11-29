export interface LayoutEdge {
  a: string;
  b: string;
  /** Attraction weight (stronger relationships sit closer). */
  w: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface LayoutOptions {
  /** Ideal distance between connected nodes. */
  k: number;
  /** Node pinned at the origin (relationships view focus). */
  fixed?: string | null;
  gravity?: number;
  /** Starting point for nodes without a cached position (e.g. their ecosystem centre). */
  seeds?: Record<string, Point>;
}

/** Above this many nodes repulsion is approximated with a Barnes–Hut quadtree. */
const EXACT_LIMIT = 250;
const THETA = 0.9;

const mulberry32 = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

interface Quad {
  x: number;
  y: number;
  size: number;
  /** Centre of mass and mass (number of bodies). */
  cx: number;
  cy: number;
  mass: number;
  /** Body index when this is a leaf with one body, -1 when empty, -2 when internal. */
  body: number;
  kids: (Quad | null)[];
}

const quad = (x: number, y: number, size: number): Quad => ({ x, y, size, cx: 0, cy: 0, mass: 0, body: -1, kids: [null, null, null, null] });

const insert = (q: Quad, i: number, px: Float64Array, py: Float64Array, depth = 0): void => {
  const x = px[i];
  const y = py[i];
  q.cx = (q.cx * q.mass + x) / (q.mass + 1);
  q.cy = (q.cy * q.mass + y) / (q.mass + 1);
  q.mass += 1;
  if (q.body === -1) {
    q.body = i;
    return;
  }
  if (depth > 40) return; // coincident points: keep them aggregated in this leaf
  if (q.body >= 0) {
    const existing = q.body;
    q.body = -2;
    place(q, existing, px, py, depth);
  }
  place(q, i, px, py, depth);
};

const place = (q: Quad, i: number, px: Float64Array, py: Float64Array, depth: number) => {
  const half = q.size / 2;
  const right = px[i] >= q.x + half ? 1 : 0;
  const bottom = py[i] >= q.y + half ? 1 : 0;
  const k = bottom * 2 + right;
  if (!q.kids[k]) q.kids[k] = quad(q.x + right * half, q.y + bottom * half, half);
  insert(q.kids[k]!, i, px, py, depth + 1);
};

/** Adds Fruchterman–Reingold repulsion (k²/d) on body i from the tree. */
const repel = (q: Quad, i: number, px: Float64Array, py: Float64Array, k2: number, out: { x: number; y: number }) => {
  if (q.mass === 0 || q.body === i) return;
  const dx = px[i] - q.cx;
  const dy = py[i] - q.cy;
  const d2 = dx * dx + dy * dy || 0.01;
  if (q.body >= 0 || (q.size * q.size) / d2 < THETA * THETA) {
    const f = (k2 * q.mass) / d2;
    out.x += dx * f;
    out.y += dy * f;
    return;
  }
  for (const kid of q.kids) if (kid) repel(kid, i, px, py, k2, out);
};

/**
 * Deterministic Fruchterman–Reingold layout (exact for small graphs, Barnes–Hut for large ones).
 * Positions are kept in `cache` so re-renders (filters, layers, time-lapse) do not reshuffle the
 * graph: when most nodes already have a position only a short, cool pass places the new ones.
 * Pure function of its inputs, so it can run in a web worker.
 */
export const layoutGraph = (ids: string[], edges: LayoutEdge[], cache: Map<string, Point>, opts: LayoutOptions): Map<string, Point> => {
  const n = ids.length;
  const k = opts.k;
  const fresh = ids.filter((id) => !cache.has(id)).length;
  const full = fresh > n * 0.4;
  const rnd = mulberry32(n * 7919 + edges.length * 31);
  const idx = new Map(ids.map((id, i) => [id, i]));
  const px = new Float64Array(n);
  const py = new Float64Array(n);

  const neighbourCached = new Map<string, Point>();
  if (!full) edges.forEach((e) => {
    if (!cache.has(e.a) && cache.has(e.b) && !neighbourCached.has(e.a)) neighbourCached.set(e.a, cache.get(e.b)!);
    if (!cache.has(e.b) && cache.has(e.a) && !neighbourCached.has(e.b)) neighbourCached.set(e.b, cache.get(e.a)!);
  });
  ids.forEach((id, i) => {
    const cached = cache.get(id);
    const seed = opts.seeds?.[id];
    const near = neighbourCached.get(id);
    let p: Point;
    if (!full && cached) p = cached;
    else if (seed) p = { x: seed.x + (rnd() - 0.5) * k, y: seed.y + (rnd() - 0.5) * k };
    else if (near) p = { x: near.x + (rnd() - 0.5) * k, y: near.y + (rnd() - 0.5) * k };
    else {
      // Golden-angle spiral: area grows with node count, so large graphs start spread out.
      const angle = i * 2.399;
      const r = k * 0.6 * Math.sqrt(i + 1);
      p = { x: Math.cos(angle) * r, y: Math.sin(angle) * r };
    }
    px[i] = p.x;
    py[i] = p.y;
  });

  const fi = opts.fixed && idx.has(opts.fixed) ? idx.get(opts.fixed)! : -1;
  if (fi >= 0) {
    px[fi] = 0;
    py[fi] = 0;
  }
  const E = edges.flatMap((e) => {
    const a = idx.get(e.a);
    const b = idx.get(e.b);
    return a == null || b == null ? [] : [[a, b, e.w] as const];
  });
  const large = n > EXACT_LIMIT;
  const iters = full ? (large ? 220 : 340) : large ? 80 : 140;
  const temp = full ? k * 1.6 * (large ? Math.max(1, Math.sqrt(n) / 20) : 1) : k * 0.4;
  const g = opts.gravity ?? 0.05;
  const k2 = k * k;
  const dx = new Float64Array(n);
  const dy = new Float64Array(n);
  const acc = { x: 0, y: 0 };

  for (let it = 0; it < iters; it++) {
    dx.fill(0);
    dy.fill(0);
    if (large) {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (let i = 0; i < n; i++) {
        minX = Math.min(minX, px[i]);
        minY = Math.min(minY, py[i]);
        maxX = Math.max(maxX, px[i]);
        maxY = Math.max(maxY, py[i]);
      }
      const root = quad(minX - 1, minY - 1, Math.max(maxX - minX, maxY - minY) + 2);
      for (let i = 0; i < n; i++) insert(root, i, px, py);
      for (let i = 0; i < n; i++) {
        acc.x = 0;
        acc.y = 0;
        repel(root, i, px, py, k2, acc);
        dx[i] += acc.x;
        dy[i] += acc.y;
      }
    } else {
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          let x = px[i] - px[j];
          let y = py[i] - py[j];
          let d2 = x * x + y * y;
          if (d2 < 0.01) {
            x = rnd() - 0.5;
            y = rnd() - 0.5;
            d2 = x * x + y * y;
          }
          const f = k2 / d2;
          dx[i] += x * f;
          dy[i] += y * f;
          dx[j] -= x * f;
          dy[j] -= y * f;
        }
      }
    }
    for (const [a, b, w] of E) {
      const x = px[a] - px[b];
      const y = py[a] - py[b];
      const f = ((Math.sqrt(x * x + y * y) || 0.01) / k) * w;
      dx[a] -= x * f;
      dy[a] -= y * f;
      dx[b] += x * f;
      dy[b] += y * f;
    }
    const t = temp * (1 - it / iters) + 0.5;
    for (let i = 0; i < n; i++) {
      if (i === fi) continue;
      dx[i] -= (px[i] * g * k) / 10;
      dy[i] -= (py[i] * g * k) / 10;
      const l = Math.hypot(dx[i], dy[i]);
      if (l > 0) {
        const s = Math.min(l, t) / l;
        px[i] += dx[i] * s;
        py[i] += dy[i] * s;
      }
    }
  }

  if (full) cache.clear();
  ids.forEach((id, i) => cache.set(id, { x: px[i], y: py[i] }));
  return cache;
};
