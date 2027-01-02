import { describe, expect, it } from 'vitest';
import {
  createResolutionGovernor,
  FULL_RESOLUTION,
  isSoftwareRenderer,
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
    Math.max(8.3, msAtFull * (resolution / full) ** 2);

const session = (
  screenDpr: number,
): ((machine: Machine, seconds: number) => Resolution[]) => {
  const governor = createResolutionGovernor(screenDpr);
  const full = Math.min(2, screenDpr);
  let resolution = full;
  return (machine, seconds) => {
    const changes: Resolution[] = [];
    let left = seconds * 1000;
    while (left > 0) {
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

const PIXEL_6_PRO = 3.5;

describe('adaptive resolution', () => {
  it('leaves a smooth scene at full resolution', () => {
    expect(session(2)(always(16.7), 20)).toEqual([]);
  });

  // A Pixel 6 Pro once went to a seventh of its screen's sharpness here.
  it('does not take slow loading for a slow phone', () => {
    const run = session(PIXEL_6_PRO);
    expect(run(always(300), 5)).toEqual([]);
    expect(run(perPixel(15), 60)).toEqual([]);
  });

  it('steps down only as far as it has to', () => {
    expect(session(PIXEL_6_PRO)(perPixel(33), 15)).toEqual([1.6]);
  });

  it('never makes a phone blurry, however slow it is', () => {
    const changes = session(PIXEL_6_PRO)(perPixel(90), 120);
    expect(changes.length).toBeGreaterThan(0);
    for (const change of changes) {
      expect(typeof change === 'number' ? change : 2).toBeGreaterThanOrEqual(
        1.25,
      );
    }
  });

  it('stays sharp on a phone that saves power at 30 frames a second', () => {
    const run = session(3);
    expect(run(always(33.3), 12)).toEqual([1.6, FULL_RESOLUTION]);
    expect(run(always(33.3), 60)).toEqual([]);
  });

  it('ignores a single long frame, such as a tab coming back', () => {
    const run = session(2);
    run(always(16.7), 10);
    let first = true;
    const hiccup: Machine = () => {
      const ms = first ? 1900 : 16.7;
      first = false;
      return ms;
    };
    expect(run(hiccup, 6)).toEqual([]);
  });

  it('returns to full when a phone turns out fast enough, but not for ever', () => {
    const run = session(2);
    run(always(16.7), 6);
    for (let i = 0; i < 2; i++) {
      expect(run(perPixel(33), 3).at(-1)).toBe(1.6);
      expect(run(always(12), 8)).toEqual([FULL_RESOLUTION]);
    }
    expect(run(perPixel(33), 3).at(-1)).toBe(1.6);
    expect(run(always(12), 30)).toEqual([]);
  });

  it('helps a machine that draws on its processor under another name', () => {
    expect(session(1)(always(900), 60).at(-1)).toBe(0.5);
  });

  it('tells software drawing from a graphics card by name', () => {
    for (const name of [
      'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)',
      'llvmpipe (LLVM 15.0.7, 256 bits)',
      'Microsoft Basic Render Driver',
    ]) {
      expect(isSoftwareRenderer(name)).toBe(true);
    }
    for (const name of ['Mali-G78', 'Apple GPU', 'NVIDIA GeForce RTX 5080']) {
      expect(isSoftwareRenderer(name)).toBe(false);
    }
  });
});
