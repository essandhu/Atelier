import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  BACK_WALL_Z,
  BOOKSHELF,
  DESK,
  WINDOW,
  lightmapIntensity,
  sunDirection,
} from '@/scene/room/layout';
import {
  sampleInsideEdges,
  withoutEnvironmentDiffuse,
} from '@/scene/room/Room';
import { presets } from '@/time-of-day/presets';
import type { TimeOfDayState } from '@/time-of-day/types';

const STATES: TimeOfDayState[] = ['morning', 'day', 'evening', 'night'];
const PUBLIC = path.resolve(__dirname, '..', '..', 'public');

describe('room layout', () => {
  it('ships the room model, both light files and the window view for every time of day', () => {
    expect(existsSync(path.join(PUBLIC, 'scene/room/room.glb'))).toBe(true);
    for (const state of STATES) {
      const { lightmap, environment } = presets[state];
      expect(existsSync(path.join(PUBLIC, lightmap)), lightmap).toBe(true);
      expect(existsSync(path.join(PUBLIC, environment)), environment).toBe(
        true,
      );
      const view = `scene/view/${state}.webp`;
      expect(existsSync(path.join(PUBLIC, view)), view).toBe(true);
    }
  });

  it('has a brightness scale for every bake', () => {
    for (const state of STATES) {
      expect(lightmapIntensity(state)).toBeGreaterThan(0);
    }
  });

  it('keeps the bookshelf in front of the back wall', () => {
    expect(BOOKSHELF.position[2] - BOOKSHELF.size[2] / 2).toBeGreaterThan(
      BACK_WALL_Z,
    );
  });

  it.each(STATES)('%s sun reaches the desk through the window', (state) => {
    const [dx, dy, dz] = sunDirection(state);
    expect(dy).toBeLessThan(0);
    // Follow a ray from the top of the window down to desk height.
    const top = WINDOW.position[1] + WINDOW.paneHeight / 2;
    const travel = (top - 0.79) / -dy;
    const x = WINDOW.position[0] + dx * travel;
    const z = WINDOW.position[2] + dz * travel;
    expect(z).toBeGreaterThan(DESK.backZ);
    expect(x).toBeGreaterThan(-DESK.width / 2);
  });
});

describe('withoutEnvironmentDiffuse', () => {
  it('drops only the soft half of the surroundings light', () => {
    const shader = withoutEnvironmentDiffuse('#include <lights_fragment_maps>');
    // If three.js rewords the line this removes, room light doubles silently.
    expect(THREE.ShaderChunk.lights_fragment_maps).toContain(
      'getIBLIrradiance',
    );
    expect(shader).not.toContain('getIBLIrradiance');
    expect(shader).toContain('getIBLRadiance');
    expect(shader).toContain('lightMapIrradiance');
  });
});

describe('sampleInsideEdges', () => {
  it.each(['vertex', 'fragment'])('changes both %s inputs', (stage) => {
    // Both stages have to agree, or the shader does not link.
    const shader = sampleInsideEdges(
      `#include <uv_pars_${stage}>\n#include <normal_pars_${stage}>`,
    );
    expect(shader).toContain('centroid varying vec2 vLightMapUv;');
    expect(shader).toContain('centroid varying vec3 vNormal;');
  });
});
