import { describe, expect, it } from 'vitest';
import {
  fitDomSize,
  projectedWidthPx,
} from '@/interaction/camera-dock/surface-size';

describe('on-object page size', () => {
  const authored = { w: 600, h: 400 };

  it('never draws text below its CSS size', () => {
    for (const projected of [300, 450, 600, 1200]) {
      expect(projected / fitDomSize(authored, projected).w).toBeGreaterThan(
        0.99,
      );
    }
  });

  it('keeps the page aspect when it shrinks', () => {
    expect(fitDomSize(authored, 300)).toEqual({ w: 300, h: 200 });
  });

  it('scales the projection with the viewport height', () => {
    const at = (h: number): number => projectedWidthPx(
        0.2,
        { position: [0, 1.4, 1.5], rotation: [0, 0, 0] },
        h,
        45,
      );
    expect(at(1000)).toBeCloseTo(at(500) * 2);
  });
});
