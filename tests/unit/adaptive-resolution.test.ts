import { describe, expect, it } from 'vitest';
import {
  createResolutionGovernor,
  FULL_RESOLUTION,
  type Resolution,
} from '@/scene/adaptive-resolution';

/** How long a frame takes at a resolution. */
type Machine = (resolution: number) => number;

const always =
  (ms: number): Machine =>
  () =>
    ms;
/** Limited by its pixels, as a weak graphics card is. */
const perPixel =
  (msAtFull: number, full = 2): Machine =>
  (resolution) =>
    Math.max(16.7, msAtFull * (resolution / full) ** 2);

const session = (
  screenDpr: number,
): ((machine: Machine, seconds: number) => Resolution[]) => {
  const governor = createResolutionGovernor(screenDpr);
  const full = Math.min(2, screenDpr);
  let resolution = full;
  return (machine, seconds) => {
    const changes: Resolution[] = [];
    let left = seconds * 1000;
    for (let frame = 0; frame < 3 || left > 0; frame++) {
      const ms = machine(resolution);
      left -= ms;
      const next = governor(ms);
      if (next === null) continue;
      changes.push(next);
      resolution = typeof next === 'number' ? next : full;
    }
    return changes;
  };
};

describe('adaptive resolution', () => {
  it('leaves a smooth scene at full resolution', () => {
    expect(session(2)(always(16.7), 20)).toEqual([]);
  });

  it('halves resolution after three frames without a graphics card', () => {
    expect(session(1)(always(2000), 6)).toEqual([0.5]);
  });

  it('steps down while that helps, and stops before the picture is blurry', () => {
    expect(session(2)(perPixel(50), 20)).toEqual([1.5]);
  });

  it('goes further down for a machine that needs it', () => {
    expect(session(2)(perPixel(95), 20)).toEqual([1.5, 1.125]);
  });

  it('stays sharp on a phone that saves power at 30 frames a second', () => {
    const run = session(3);
    expect(run(always(33.3), 5)).toEqual([1.5, FULL_RESOLUTION]);
    expect(run(always(33.3), 60)).toEqual([]);
  });

  it('is sharp again after slow loading on a phone that saves power', () => {
    const run = session(3);
    expect(run(always(400), 1.2)).toEqual([0.5]);
    const changes = run(always(33.3), 30);
    expect(changes.at(-1)).toEqual(FULL_RESOLUTION);
  });

  it('ignores a single long frame, such as a tab coming back', () => {
    const run = session(2);
    run(always(16.7), 2);
    let first = true;
    const hiccup: Machine = () => {
      const ms = first ? 900 : 16.7;
      first = false;
      return ms;
    };
    expect(run(hiccup, 4)).toEqual([]);
  });

  it('returns to full once after slow loading, then never again', () => {
    const run = session(2);
    expect(run(always(400), 1.2)).toEqual([0.5]);
    expect(run(always(16.7), 3)).toEqual([FULL_RESOLUTION]);
    expect(run(always(400), 1.2)).toEqual([0.5]);
    expect(run(always(16.7), 10)).toEqual([]);
  });
});
