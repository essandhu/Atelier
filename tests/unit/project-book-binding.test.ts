import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  createBindingMaterial,
  grainMaps,
} from '@/scene/project-books/binding-material';
import {
  COVER_HEIGHT,
  SPINE_HEIGHT,
  SPINE_TOP,
  STAMP_SIZE,
  titleSize,
} from '@/scene/project-books/stamp';
import { spineMaterialParams } from '@/scene/project-books/spine-design';
import { yawForIndex } from '@/scene/project-books/stack-config';

const ROOT = path.resolve(__dirname, '..', '..');
const BINDINGS = ['cloth', 'leather', 'paper', 'wax'] as const;

describe('binding textures', () => {
  it.each(BINDINGS)('%s has its maps on disk', (binding) => {
    for (const file of Object.values(grainMaps(binding))) {
      expect(existsSync(path.join(ROOT, 'public', file)), file).toBe(true);
    }
  });

  it.each(BINDINGS)('%s keeps one list of maps', (binding) => {
    // A new list on each render made every book build itself again.
    expect(grainMaps(binding)).toBe(grainMaps(binding));
  });

  it('credits every scanned material that ships', () => {
    const credits = readFileSync(path.join(ROOT, 'CREDITS.md'), 'utf8');
    for (const material of ['walnut', 'cloth', 'leather']) {
      expect(credits).toContain(`public/scene/textures/${material}/`);
    }
    expect(credits).toContain('public/scene/view/');
  });
});

describe('createBindingMaterial', () => {
  it('changes every part of the three.js shader it means to', () => {
    const material = createBindingMaterial(
      'leather',
      spineMaterialParams(
        { color: '#2a6a5e', material: 'leather', accent: false },
        new THREE.Color('#c77a3b'),
      ),
      { normalMap: new THREE.Texture(), detailMap: new THREE.Texture() },
      new THREE.Texture(),
    );
    const shader = {
      uniforms: {} as Record<string, THREE.IUniform>,
      vertexShader: THREE.ShaderLib.physical.vertexShader,
      fragmentShader: THREE.ShaderLib.physical.fragmentShader,
    };
    material.onBeforeCompile(
      shader as unknown as THREE.WebGLProgramParametersWithUniforms,
      null as unknown as THREE.WebGLRenderer,
    );
    // If three.js renames a chunk, the book silently turns plain.
    for (const mark of [
      'uniform vec3 uDye;',
      'grain.g * uGloss',
      'float metalnessFactor = foil',
      'dHdxy_fwd()',
      'totalEmissiveRadiance *= foil',
    ]) {
      expect(shader.fragmentShader).toContain(
        mark,
      );
    }
    expect(THREE.ShaderChunk.bumpmap_pars_fragment).toContain('dHdxy_fwd()');
    expect(THREE.ShaderChunk.bumpmap_pars_fragment).toContain(
      'perturbNormalArb(',
    );
  });
});

describe('title stamp', () => {
  it('lays the cover and the spine out as projectBook.glb expects', () => {
    // COVER_V and SPINE_V in scripts/blender/build_project_book.py.
    const script = readFileSync(
      path.join(ROOT, 'scripts/blender/build_project_book.py'),
      'utf8',
    );
    expect(script).toContain('COVER_V, SPINE_V = .2, .15');
    expect(COVER_HEIGHT / STAMP_SIZE).toBeCloseTo(1 - 0.2, 2);
    expect(SPINE_HEIGHT / STAMP_SIZE).toBeCloseTo(0.15, 2);
    expect(SPINE_TOP).toBeGreaterThan(COVER_HEIGHT);
  });

  it('shrinks a long title to fit and leaves a short one large', () => {
    const widthPerPx = (letters: number) => (px: number) => px * 0.7 * letters;
    const short = titleSize(widthPerPx(5), 500);
    const long = titleSize(widthPerPx(18), 500);
    expect(long).toBeLessThan(short);
    expect(widthPerPx(18)(long)).toBeLessThanOrEqual(500);
  });
});

describe('book stack', () => {
  it('turns every spine, and the title on it, to the visitor', () => {
    const towardVisitor = new THREE.Vector3(0, 0, 1);
    for (let i = 0; i < 4; i += 1) {
      const spine = new THREE.Vector3(0, 0, -1).applyAxisAngle(
        new THREE.Vector3(0, 1, 0),
        yawForIndex(i),
      );
      expect(spine.dot(towardVisitor)).toBeGreaterThan(0.95);
    }
  });
});
