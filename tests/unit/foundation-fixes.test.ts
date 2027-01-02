import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import nextConfig from '../../next.config.mjs';
import { LAMP_LIGHT_COLOR } from '@/scene/lighting/RealTimeLights';
import { heroPageTilt } from '@/scene/hero-book/positions';

describe('lamp light', () => {
  it('is warm whatever the time of day', () => {
    const { r, b } = new THREE.Color(LAMP_LIGHT_COLOR);
    expect(r).toBeGreaterThan(b * 2);
  });
});

describe('hero book pages', () => {
  it('rise away from the spine instead of sinking into the desk', () => {
    const outerEdge = (side: 'left' | 'right'): number =>
      new THREE.Vector3(side === 'left' ? -1 : 1, 0, 0).applyEuler(
        new THREE.Euler(0, 0, heroPageTilt(side)),
      ).y;
    expect(outerEdge('left')).toBeGreaterThan(0);
    expect(outerEdge('right')).toBeGreaterThan(0);
  });
});

describe('content security policy', () => {
  it('lets the model and texture decoders run', async () => {
    const rules = await nextConfig.headers!();
    const csp = rules
      .flatMap((rule) => rule.headers)
      .find((h) => h.key.startsWith('Content-Security-Policy'))!.value;
    const directive = (name: string): string =>
      csp.split(';').find((d) => d.trim().startsWith(name)) ?? '';
    expect(directive('script-src')).toContain("'wasm-unsafe-eval'");
    expect(directive('connect-src')).toContain('blob:');
  });
});
