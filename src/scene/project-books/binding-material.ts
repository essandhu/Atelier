import * as THREE from 'three';
import type { SpineMaterialParams } from '@/scene/project-books/spine-design';
import type { Project } from '@/content/projects/schemas';

type Binding = Project['spine']['material'];

type GrainFiles = Record<'normalMap' | 'detailMap', string>;

const filesFor = (grain: string): GrainFiles => ({
  normalMap: `/scene/textures/${grain}/normal.webp`,
  detailMap: `/scene/textures/${grain}/detail.webp`,
});

// Waxed bindings are polished leather, so they share its grain.
const GRAIN_FILES: Record<Binding, GrainFiles> = {
  cloth: filesFor('cloth'),
  leather: filesFor('leather'),
  paper: filesFor('paper'),
  wax: filesFor('leather'),
};

/**
 * Files for a binding: its relief, and its brightness, gloss and hollows.
 * Always the same object for a binding: `useTexture` returns new textures for
 * a new object, and the book would then be built again on every render.
 */
export const grainMaps = (binding: Binding): GrainFiles =>
  GRAIN_FILES[binding];

export const asGrainMap = (texture: THREE.Texture): void => {
  // Books share these. Setting one up again would upload it again.
  if (texture.wrapS === THREE.RepeatWrapping && !texture.flipY) return;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.flipY = false;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
};

const RELIEF: Record<Binding, number> = {
  cloth: 1,
  leather: 1.1,
  paper: 0.5,
  wax: 0.7,
};

// Mean roughness stored in each detail map, so a preset can shift it.
const STORED_ROUGHNESS: Record<Binding, number> = {
  cloth: 0.82,
  leather: 0.46,
  paper: 0.86,
  wax: 0.46,
};

const COLOUR = /* glsl */ `
  vec4 grain = texture2D( map, vMapUv );
  vec4 stamp = texture2D( bumpMap, vBumpMapUv );
  float label = smoothstep( 0.55, 0.85, stamp.b );
  float wear = min( stamp.b * 2.0, 1.0 ) * ( 1.0 - label );
  // Foil does not reach the bottom of the grain, so it looks hand-stamped.
  float foil = stamp.g * mix( smoothstep( 0.12, 0.4, grain.r ), 1.0, max( label, 0.45 ) );
  // Dye in cloth and hide is never as pure as a colour on a screen.
  vec3 dye = mix( uDye, vec3( dot( uDye, vec3( 0.2126, 0.7152, 0.0722 ) ) ), 0.22 ) * 0.85;
  vec3 dyed = dye * grain.r * 2.0 * mix( 0.72, 1.0, grain.b );
  dyed = mix( dyed, dyed * 1.7 + 0.035, wear );
  dyed = mix( dyed, vec3( 0.62, 0.53, 0.38 ) * ( 0.75 + 0.5 * grain.r ), label );
  diffuseColor.rgb = mix( dyed, mix( vec3( 0.86, 0.62, 0.28 ), vec3( 0.05, 0.035, 0.025 ), label ), foil );
`;

/**
 * The surface of one book: a scanned grain dyed in the project's colour, with
 * its title and gilding pressed in. `stamp` must use the second coordinates.
 */
export const createBindingMaterial = (
  binding: Binding,
  spine: SpineMaterialParams,
  grain: { normalMap: THREE.Texture; detailMap: THREE.Texture },
  stamp: THREE.Texture,
): THREE.MeshStandardMaterial => {
  const material = new THREE.MeshStandardMaterial({
    map: grain.detailMap,
    normalMap: grain.normalMap,
    // three.js only reads the red channel of this one, which is the height.
    bumpMap: stamp,
    bumpScale: 1.6,
    metalness: 0,
    roughness: 1,
    emissive: spine.emissive.clone(),
    emissiveIntensity: spine.emissiveIntensity,
  });
  material.normalScale.set(RELIEF[binding], -RELIEF[binding]);
  const gloss = spine.roughness / STORED_ROUGHNESS[binding];
  material.onBeforeCompile = (shader) => {
    shader.uniforms['uDye'] = { value: spine.color };
    shader.uniforms['uGloss'] = { value: gloss };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uDye;\nuniform float uGloss;',
      )
      .replace('#include <map_fragment>', COLOUR)
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor = clamp( grain.g * uGloss, 0.2, 1.0 );
        roughnessFactor = mix( roughnessFactor, 0.85, label );
        roughnessFactor = mix( roughnessFactor, mix( 0.3, 0.6, label ), foil );`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        'float metalnessFactor = foil * ( 1.0 - label ) * 0.9;',
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );`,
      )
      // The glow lives in the lettering, as if the foil caught a light.
      .replace(
        '#include <emissivemap_fragment>',
        'totalEmissiveRadiance *= foil * ( 1.0 - label );',
      );
  };
  material.customProgramCacheKey = () => 'atelier-binding';
  return material;
};
