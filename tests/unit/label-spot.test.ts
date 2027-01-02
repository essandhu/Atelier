import { describe, expect, it } from 'vitest';
import { labelSpot, type Edges } from '@/interaction/marker/label-spot';

const screen = { width: 1280, height: 800 };
const label = { width: 300, height: 280 };
const at = (left: number, top: number, width = 200, height = 60): Edges => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
});

describe('labelSpot', () => {
  it('sits above the middle of the object', () => {
    expect(labelSpot(at(500, 500), label, screen)).toEqual([450, 208]);
  });

  it('goes below when there is no room above', () => {
    expect(labelSpot(at(500, 100), label, screen)).toEqual([450, 172]);
  });

  it('goes beside an object with no room above or below', () => {
    const tall = at(700, 200, 200, 450);
    expect(labelSpot(tall, label, screen)).toEqual([388, 285]);
    expect(labelSpot(at(100, 200, 200, 450), label, screen)).toEqual([
      312, 285,
    ]);
  });

  it('stays on screen at the sides, and when nothing fits', () => {
    expect(labelSpot(at(1150, 500), label, screen)[0]).toBe(972);
    expect(labelSpot(at(0, 0, 1280, 800), label, screen)).toEqual([490, 8]);
    expect(labelSpot(at(0, 300), label, { width: 280, height: 800 })[0]).toBe(
      8,
    );
  });
});
