import { describe, expect, it } from 'vitest';
import { createShadowClock } from '@/scene/lighting/ShadowRefresh';

const FRAME = 1 / 60;
const drawnIn = (
  clock: ReturnType<typeof createShadowClock>,
  seconds: number,
  isMoving = false,
): number => {
  let drawn = 0;
  for (let t = 0; t < seconds; t += FRAME) {
    if (clock.isDue(FRAME, isMoving)) drawn += 1;
  }
  return drawn;
};

describe('createShadowClock', () => {
  it('draws the shadows now and then while the desk is at rest', () => {
    const clock = createShadowClock();
    drawnIn(clock, 4);
    const drawn = drawnIn(clock, 2);
    expect(drawn).toBeGreaterThanOrEqual(3);
    expect(drawn).toBeLessThanOrEqual(5);
  });

  it('draws them in every frame after something changes', () => {
    const clock = createShadowClock();
    drawnIn(clock, 4);
    clock.wake();
    expect(drawnIn(clock, 2)).toBeGreaterThanOrEqual(120);
  });

  it('draws them in every frame for as long as an object moves', () => {
    const clock = createShadowClock();
    expect(drawnIn(clock, 6, true)).toBeGreaterThanOrEqual(360);
  });

  it('draws them in every second frame on a phone, moving or not', () => {
    const clock = createShadowClock(2);
    const drawn = drawnIn(clock, 2, true);
    expect(drawn).toBeGreaterThanOrEqual(59);
    expect(drawn).toBeLessThanOrEqual(61);
    drawnIn(clock, 4);
    const atRest = drawnIn(clock, 2);
    expect(atRest).toBeGreaterThanOrEqual(3);
  });
});
