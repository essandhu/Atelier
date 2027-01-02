import { describe, expect, it } from 'vitest';
import {
  createResolutionGovernor,
  FULL_RESOLUTION,
  type Resolution,
} from '@/scene/adaptive-resolution';

const run = (
  governor: (frameMs: number) => Resolution | null,
  frameMs: number,
  seconds: number,
): Resolution[] => {
  const changes: Resolution[] = [];
  const frames = Math.max(3, Math.ceil((seconds * 1000) / frameMs));
  for (let i = 0; i < frames; i++) {
    const next = governor(frameMs);
    if (next !== null) changes.push(next);
  }
  return changes;
};

describe('adaptive resolution', () => {
  it('leaves a smooth scene at full resolution', () => {
    expect(run(createResolutionGovernor(2), 16.7, 20)).toEqual([]);
  });

  it('halves resolution after three frames without a graphics card', () => {
    expect(run(createResolutionGovernor(1), 2000, 6)).toEqual([0.5]);
  });

  it('steps down gently, and stops at one pixel per pixel', () => {
    expect(run(createResolutionGovernor(2), 33, 20)).toEqual([1.5, 1.125, 1]);
  });

  it('ignores a single long frame, such as a tab coming back', () => {
    const governor = createResolutionGovernor(2);
    run(governor, 16.7, 2);
    expect(governor(30_000)).toBeNull();
    expect(run(governor, 16.7, 2)).toEqual([]);
  });

  it('returns to full once after slow loading, then never again', () => {
    const governor = createResolutionGovernor(2);
    expect(run(governor, 400, 1.2)).toEqual([0.5]);
    expect(run(governor, 16.7, 3)).toEqual([FULL_RESOLUTION]);
    expect(run(governor, 400, 1.2)).toEqual([0.5]);
    expect(run(governor, 16.7, 10)).toEqual([]);
  });
});
