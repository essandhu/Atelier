import { describe, expect, it } from 'vitest';
import { placeTags, type Tag } from '@/interaction/marker/name-layout';

const tag = (x: number, y: number, width = 80): Tag => ({
  x,
  y,
  width,
  height: 32,
});

const overlaps = (tags: Tag[], spots: [number, number][]): boolean =>
  tags.some((a, i) =>
    tags.some((b, j) => {
      if (i >= j) return false;
      const [ax, ay] = spots[i]!;
      const [bx, by] = spots[j]!;
      return (
        ax < bx + b.width &&
        bx < ax + a.width &&
        ay < by + b.height &&
        by < ay + a.height
      );
    }),
  );

describe('placeTags', () => {
  it('centres a lone name on its object', () => {
    expect(placeTags([tag(200, 300)], 800, 600)).toEqual([[160, 284]]);
  });

  it('keeps names inside the window', () => {
    const [left, right] = placeTags([tag(2, 300), tag(389, 100)], 390, 844);
    expect(left![0]).toBe(8);
    expect(right![0]).toBe(390 - 80 - 8);
  });

  it('separates a stack of books, in order', () => {
    const tags = [tag(300, 400), tag(302, 408, 110), tag(298, 416), tag(260, 420)];
    const spots = placeTags(tags, 390, 844);
    expect(overlaps(tags, spots)).toBe(false);
    expect(spots[0]![1]).toBeLessThan(spots[1]![1]);
    expect(spots[1]![1]).toBeLessThan(spots[2]![1]);
  });
});
