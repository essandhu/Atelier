export type Point = readonly [number, number];

const cross = (o: Point, a: Point, b: Point): number =>
  (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

/** Smallest convex shape around a set of points, in drawing order. */
export const convexHull = (points: readonly Point[]): Point[] => {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (sorted.length < 3) return sorted;
  const half = (from: readonly Point[]): Point[] => {
    const chain: Point[] = [];
    for (const p of from) {
      while (
        chain.length > 1 &&
        cross(chain[chain.length - 2]!, chain[chain.length - 1]!, p) <= 0
      ) {
        chain.pop();
      }
      chain.push(p);
    }
    chain.pop();
    return chain;
  };
  return [...half(sorted), ...half(sorted.reverse())];
};

/**
 * Pushes an outline away from its centre by `gap` pixels, so the ring sits
 * around an object instead of on top of its edges.
 */
export const expand = (hull: readonly Point[], gap: number): Point[] => {
  const n = hull.length;
  if (n < 3) return [...hull];
  return hull.map((p, i) => {
    const before = hull[(i + n - 1) % n]!;
    const after = hull[(i + 1) % n]!;
    const normal = (a: Point, b: Point): Point => {
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[1] - a[1]) / length, -(b[0] - a[0]) / length];
    };
    const n1 = normal(before, p);
    const n2 = normal(p, after);
    const x = n1[0] + n2[0];
    const y = n1[1] + n2[1];
    // Sharp corners would shoot far out, so the reach is limited.
    const reach = gap / Math.max(0.5, (x * x + y * y) / 2);
    return [p[0] + x * reach, p[1] + y * reach] as Point;
  });
};

/** Closed SVG path through the points, with each corner rounded. */
export const roundedPath = (
  points: readonly Point[],
  radius: number,
): string => {
  const n = points.length;
  if (n < 3) return '';
  const f = (v: number): string => v.toFixed(1);
  const towards = (from: Point, to: Point): Point => {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    const t = Math.min(radius, length / 2) / length;
    return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
  };
  const parts = points.map((p, i) => {
    const start = towards(p, points[(i + n - 1) % n]!);
    const end = towards(p, points[(i + 1) % n]!);
    return `${i === 0 ? 'M' : 'L'}${f(start[0])} ${f(start[1])}Q${f(p[0])} ${f(p[1])} ${f(end[0])} ${f(end[1])}`;
  });
  return `${parts.join('')}Z`;
};
