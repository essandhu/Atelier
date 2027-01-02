import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import '@/scene/lighting/soft-shadows';

describe('soft shadows', () => {
  it('replaces only the shadow filter the scene uses', () => {
    const chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
    // If three.js rewords its code, the staircase comes back silently.
    expect(chunk).toContain('shadow /= 16.0;');
    expect(chunk).not.toContain('1.0 / 17.0');
    expect(chunk).toContain('SHADOWMAP_TYPE_PCF_SOFT');
    expect(chunk.match(/#if/g)?.length).toBe(chunk.match(/#endif/g)?.length);
  });
});
