'use client';

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { findAssetNode, useSceneModel } from '@/asset/useSceneModel';
import { useObjectClips } from '@/interaction/skinned-motion/useObjectClips';
import type { SpineMaterialParams } from '@/scene/project-books/spine-design';

export interface ProjectBookModelProps {
  spine: SpineMaterialParams;
  isActive: boolean;
  /** Receives the spine material so the owner can drive the hover glow. */
  spineMaterialRef: React.RefObject<THREE.MeshStandardMaterial | null>;
}

// One GLB serves every project, so the cloth is re-dyed per book. Weave detail
// comes from the texture's brightness, and the gilding (the only strongly
// yellow-red part of the map) keeps its own colour.
const dyeCloth = (
  source: THREE.MeshStandardMaterial,
  color: THREE.Color,
): THREE.MeshStandardMaterial => {
  const material = source.clone();
  material.onBeforeCompile = (shader) => {
    shader.uniforms['uDye'] = { value: color };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uDye;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float weave = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        float gilt = smoothstep(0.02, 0.10, diffuseColor.r - diffuseColor.g);
        vec3 dyed = uDye * clamp(weave / 0.06, 0.55, 1.5);
        diffuseColor.rgb = mix(dyed, diffuseColor.rgb, gilt);`,
      );
  };
  material.customProgramCacheKey = () => 'atelier-book-cloth';
  return material;
};

const CLOTH_NODES = ['projectBook:cover', 'projectBook:back'] as const;

export const ProjectBookModel = ({
  spine,
  isActive,
  spineMaterialRef,
}: ProjectBookModelProps): React.ReactElement => {
  const { root, clips } = useSceneModel('projectBook');

  const materials = useMemo(() => {
    const spineMesh = findAssetNode(root, 'projectBook:spine');
    if (!(spineMesh instanceof THREE.Mesh)) return null;
    const source = spineMesh.material as THREE.MeshStandardMaterial;
    const cloth = dyeCloth(source, spine.color);
    const spineCloth = dyeCloth(source, spine.color);
    spineCloth.emissive = spine.emissive.clone();
    spineCloth.emissiveIntensity = spine.emissiveIntensity;
    spineMesh.material = spineCloth;
    for (const name of CLOTH_NODES) {
      const node = findAssetNode(root, name);
      if (node instanceof THREE.Mesh) node.material = cloth;
    }
    return { cloth, spineCloth };
  }, [root, spine]);

  useEffect(() => {
    spineMaterialRef.current = materials?.spineCloth ?? null;
    return () => {
      spineMaterialRef.current = null;
    };
  }, [materials, spineMaterialRef]);

  useObjectClips({ root, clips, isActive });

  return <primitive object={root} />;
};
