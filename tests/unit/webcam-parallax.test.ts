import { describe, expect, it } from 'vitest';
import {
  applyOneEuro,
  createHeadFollower,
  DEAD_ZONE_CM,
  FORGET_PICTURES,
  FORGET_S,
  headToOffset,
  headToPointer,
  readHead,
  SETTLE_S,
  X_LIMIT,
  Y_LIMIT,
  Z_LIMIT,
  type HeadReading,
  type OneEuroState,
} from '@/interaction/webcam/parallax';

const rest: HeadReading = { x: 0, y: 0, z: -55, aimX: 0, aimY: 0 };
const at = (change: Partial<HeadReading>): HeadReading => ({
  ...rest,
  ...change,
});

describe('readHead', () => {
  // Column by column: no turn, 3 cm right in the picture, 2 up, 50 away.
  const level = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 3, 2, -50, 1];

  it('mirrors the picture, so right is the right of the visitor', () => {
    expect(readHead(level)).toEqual({ x: -3, y: 2, z: -50, aimX: 0, aimY: 0 });
  });

  it('aims where the face is turned', () => {
    const turned = [...level];
    turned[8] = -Math.sin(0.3);
    turned[10] = Math.cos(0.3);
    expect(readHead(turned).aimX).toBeCloseTo(12 * Math.sin(0.3));
  });
});

describe('headToOffset', () => {
  it('keeps still while the head does', () => {
    const small = DEAD_ZONE_CM * 0.9;
    expect(
      headToOffset(at({ x: small, y: -small, z: -55 + small }), rest),
    ).toEqual({ x: 0, y: 0, z: 0 });
  });

  it('moves with the head: right, up, and in when it comes closer', () => {
    const offset = headToOffset(at({ x: 4, y: 3, z: -50 }), rest);
    expect(offset.x).toBeGreaterThan(0.03);
    expect(offset.y).toBeGreaterThan(0.03);
    expect(offset.z).toBeLessThan(-0.03);
  });

  it('ignores turning the head', () => {
    expect(headToOffset(at({ aimX: 8, aimY: 5 }), rest)).toEqual({
      x: 0,
      y: 0,
      z: 0,
    });
  });

  it('stops at the furthest places the layout is made for', () => {
    const far = headToOffset(at({ x: 60, y: 60, z: 60 }), rest);
    expect(far).toEqual({ x: X_LIMIT, y: Y_LIMIT, z: -Z_LIMIT });
    const other = headToOffset(at({ x: -60, y: -60, z: -160 }), rest);
    expect(other).toEqual({ x: -X_LIMIT, y: -Y_LIMIT, z: Z_LIMIT });
  });
});

describe('headToPointer', () => {
  it('moves by leaning and by turning', () => {
    const lean = headToPointer(at({ x: 3 }), rest).x;
    const turn = headToPointer(at({ aimX: 3 }), rest).x;
    expect(lean).toBeGreaterThan(0.3);
    expect(turn).toBeCloseTo(lean);
  });
});

describe('createHeadFollower', () => {
  const settle = (follow: ReturnType<typeof createHeadFollower>, from = 0) => {
    let t = from;
    for (; t <= from + SETTLE_S + 0.1; t += 1 / 30) follow(rest, t);
    return t;
  };

  it('learns the resting position before it moves anything', () => {
    const follow = createHeadFollower();
    expect(follow(rest, 0)).toEqual({
      offset: { x: 0, y: 0, z: 0 },
      pointer: null,
    });
    const t = settle(follow);
    expect(follow(rest, t)?.pointer).toEqual({ x: 0, y: 0 });
  });

  it('eases towards a new position', () => {
    const follow = createHeadFollower();
    const t = settle(follow);
    const first = follow(at({ x: 8 }), t)!.offset.x;
    const second = follow(at({ x: 8 }), t + 1 / 30)!.offset.x;
    expect(first).toBeLessThan(X_LIMIT);
    expect(second).toBeGreaterThan(first);
  });

  it('starts over when the face comes back after a while', () => {
    const follow = createHeadFollower();
    const t = settle(follow);
    expect(follow(null, t)).toBeNull();
    expect(follow(at({ x: 9 }), t + 0.3)?.pointer).not.toBeNull();
    for (let i = 0; i < FORGET_PICTURES; i += 1) follow(null, t + 1 + i / 30);
    const back = follow(at({ x: 9 }), t + 1 + FORGET_S + 0.1);
    expect(back?.pointer).toBeNull();
  });

  it('keeps the resting position on a slow computer', () => {
    const follow = createHeadFollower();
    const t = settle(follow);
    const update = follow(at({ x: 9 }), t + FORGET_S * 2);
    expect(update?.pointer?.x).toBeGreaterThan(0.5);
  });

  it('keeps it when a slow computer loses a quick turn of the head', () => {
    const follow = createHeadFollower();
    const t = settle(follow);
    follow(null, t + 1);
    follow(null, t + 2);
    const update = follow(at({ x: 9 }), t + 3);
    expect(update?.pointer?.x).toBeGreaterThan(0.5);
  });
});

describe('applyOneEuro', () => {
  const params = { minCutoff: 1, beta: 0.01, dCutoff: 1 };

  it('first sample returns the raw input (initialization)', () => {
    const state: OneEuroState = { xPrev: null, dxPrev: 0, tPrev: 0 };
    expect(applyOneEuro(1, state, 0, params)).toBe(1);
  });

  it('reduces a step-function input to a damped ramp once initialized', () => {
    const state: OneEuroState = { xPrev: null, dxPrev: 0, tPrev: 0 };
    applyOneEuro(0, state, 0, params);
    let previous = 0;
    for (let i = 1; i <= 20; i += 1) {
      const sample = applyOneEuro(1, state, i / 60, params);
      expect(sample).toBeGreaterThan(previous);
      expect(sample).toBeLessThan(1);
      previous = sample;
    }
  });
});
