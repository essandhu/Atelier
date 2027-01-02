import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  directGrade,
  exposureFactor,
  withDirectGrade,
} from '@/scene/post-processing/direct-grade';
import { presets } from '@/time-of-day/presets';

describe('look of a phone, which draws without effects', () => {
  it('fills the slot that three.js leaves for a tone mapping', () => {
    const empty =
      'before vec3 CustomToneMapping( vec3 color ) { return color; } after';
    expect(withDirectGrade(empty)).toContain('AgXToneMapping( color )');
    // Fails when a new three.js moves the slot, which would undo the look.
    expect(THREE.ShaderChunk.tonemapping_pars_fragment).toContain(
      'vec3 grade',
    );
  });

  it('has the grade of every time of day, told apart by exposure', () => {
    const factors = Object.values(presets).map((p) =>
      exposureFactor(p.exposure),
    );
    factors.sort((a, b) => a - b);
    for (let i = 1; i < factors.length; i++) {
      expect(factors[i]! - factors[i - 1]!).toBeGreaterThan(0.01);
    }
    const code = directGrade(Object.values(presets));
    for (const factor of factors) expect(code).toContain(factor.toFixed(5));
  });
});
