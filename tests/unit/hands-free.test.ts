import { describe, expect, it } from 'vitest';
import {
  createHandsFree,
  HOLD_S,
  nearestSpot,
  PAUSE_S,
  TOP_SCROLL_SPEED,
  type HandsFreeResult,
  type Place,
  type Spot,
} from '@/interaction/webcam/hands-free';
import type { Pointer } from '@/interaction/webcam/parallax';

const spot = (id: string, x: number, y: number): Spot => ({
  id,
  left: x - 40,
  right: x + 40,
  top: y - 30,
  bottom: y + 30,
});

const desk: Place = {
  kind: 'desk',
  spots: [spot('globe', 100, 300), spot('book', 400, 300), spot('board', 700, 300)],
};
const page: Place = { kind: 'page', right: 'close' };
const middle: Pointer = { x: 0, y: 0 };

/** Runs at 30 pictures a second and remembers what happened. */
const visitor = () => {
  const step = createHandsFree();
  let t = 0;
  return (pointer: Pointer | null, place: Place, seconds: number) => {
    let last!: HandsFreeResult;
    let confirmed = 0;
    const end = t + seconds;
    while (t < end) {
      t += 1 / 30;
      last = step(pointer, place, t);
      if (last.isConfirmed) confirmed += 1;
    }
    return { ...last, confirmed };
  };
};

describe('choosing an object', () => {
  it('takes the nearest one', () => {
    const { spots } = desk;
    expect(nearestSpot({ x: -1, y: 0 }, spots, null)).toBe('globe');
    expect(nearestSpot(middle, spots, null)).toBe('book');
    expect(nearestSpot({ x: 1, y: 0 }, spots, null)).toBe('board');
  });

  it('does not flicker between two that are equally near', () => {
    const half = { x: 0.5, y: 0 };
    expect(nearestSpot(half, desk.spots, 'book')).toBe('book');
    expect(nearestSpot(half, desk.spots, 'board')).toBe('board');
  });
});

describe('opening with the head', () => {
  const look = PAUSE_S + 0.2;

  it('opens what is held for long enough, once', () => {
    const go = visitor();
    go(middle, desk, look);
    const early = go({ x: 1, y: 0 }, desk, HOLD_S * 0.8);
    expect(early.chosen).toBe('board');
    expect(early.confirmed).toBe(0);
    expect(go({ x: 1, y: 0 }, desk, 3).confirmed).toBe(1);
  });

  it('never opens anything for someone who just sits there', () => {
    expect(visitor()(middle, desk, 20).confirmed).toBe(0);
  });

  it('starts again after moving away', () => {
    const go = visitor();
    go(middle, desk, look);
    expect(go({ x: 1, y: 0 }, desk, 1.3).progress).toBeGreaterThan(0.3);
    expect(go({ x: -1, y: 0 }, desk, 0.2).progress).toBe(0);
  });

  it('pauses while there is no face', () => {
    const go = visitor();
    go(middle, desk, look);
    go({ x: 1, y: 0 }, desk, 1.3);
    expect(go(null, desk, 0.1)).toMatchObject({ chosen: null, progress: 0 });
    expect(go({ x: 1, y: 0 }, desk, 5).confirmed).toBe(0);
  });

  it('cannot choose while something is moving', () => {
    expect(visitor()({ x: 1, y: 0 }, { kind: 'busy' }, 4)).toMatchObject({
      chosen: null,
      confirmed: 0,
      scroll: 0,
    });
  });
});

describe('reading with the head', () => {
  it('scrolls down with the head lowered, up with it raised', () => {
    const go = visitor();
    expect(go(middle, page, 1).scroll).toBe(0);
    const down = go({ x: 0, y: -0.8 }, page, 0.5).scroll;
    const further = go({ x: 0, y: -1.3 }, page, 0.5).scroll;
    expect(down).toBeGreaterThan(0);
    expect(further).toBeGreaterThan(down);
    expect(further).toBeLessThanOrEqual(TOP_SCROLL_SPEED);
    expect(go({ x: 0, y: 0.9 }, page, 0.5).scroll).toBeLessThan(0);
    expect(go(middle, page, 0.1).scroll).toBe(0);
  });

  it('waits for a level head, which may still be at the opened object', () => {
    const go = visitor();
    const low = { x: 1.2, y: -1 };
    expect(go(low, page, 4)).toMatchObject({ scroll: 0, confirmed: 0 });
  });

  it('closes when the head is turned to the side and held', () => {
    const go = visitor();
    go(middle, page, 1);
    const turned = go({ x: 1, y: 0 }, page, 1);
    expect(turned.chosen).toBe('close');
    expect(turned.scroll).toBe(0);
    expect(go({ x: 1, y: 0 }, page, 1.5).confirmed).toBe(1);
  });

  it('turns to either side, and comes back to the middle in between', () => {
    const go = visitor();
    const book: Place = { kind: 'page', left: 'previous', right: 'next' };
    go(middle, book, 1);
    expect(go({ x: 1, y: 0 }, book, 1).chosen).toBe('next');
    expect(go({ x: 1, y: 0 }, book, 6).confirmed).toBe(1);
    go(middle, book, 1);
    expect(go({ x: -1, y: 0 }, book, 1).chosen).toBe('previous');
    expect(go({ x: -1, y: 0 }, book, 1.5).confirmed).toBe(1);
  });

  it('still closes when a quick turn loses the face for a moment', () => {
    const go = visitor();
    go(middle, page, 1);
    go(null, page, 0.3);
    expect(go({ x: 1, y: 0 }, page, 2.5).confirmed).toBe(1);
  });
});
