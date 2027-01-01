import { describe, expect, it } from 'vitest';
import {
  convexHull,
  expand,
  roundedPath,
  type Point,
} from '@/interaction/marker/outline';

const SQUARE: Point[] = [
  [0, 0],
  [10, 0],
  [10, 10],
  [0, 10],
];

const sorted = (points: readonly Point[]): string[] =>
  points.map((p) => p.map((v) => Math.round(v)).join()).sort();

describe('convexHull', () => {
  it('keeps the corners and drops everything inside or along an edge', () => {
    const hull = convexHull([...SQUARE, [5, 5], [5, 0], [2, 7]]);
    expect(sorted(hull)).toEqual(sorted(SQUARE));
  });
});

describe('expand', () => {
  it('moves every side outwards by the gap', () => {
    const grown = expand(convexHull(SQUARE), 3);
    expect(sorted(grown)).toEqual(
      sorted([
        [-3, -3],
        [13, -3],
        [13, 13],
        [-3, 13],
      ]),
    );
  });

  it('does not let a needle-sharp corner shoot across the screen', () => {
    const needle = convexHull([
      [0, 0],
      [200, 2],
      [200, -2],
    ]);
    const reach = Math.max(
      ...expand(needle, 5).map((p, i) =>
        Math.hypot(p[0] - needle[i]![0], p[1] - needle[i]![1]),
      ),
    );
    expect(reach).toBeLessThan(25);
  });
});

describe('roundedPath', () => {
  it('draws one closed shape with a curve per corner', () => {
    const path = roundedPath(SQUARE, 2);
    expect(path).toMatch(/^M.*Z$/);
    expect(path.match(/Q/g)).toHaveLength(4);
  });

  it('draws nothing when the object has no visible area', () => {
    expect(roundedPath([[1, 1]], 2)).toBe('');
  });
});
