'use client';

import { useEffect, useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { findAssetNode, useSceneModel } from '@/asset/useSceneModel';
import { useObjectClips } from '@/interaction/skinned-motion/useObjectClips';
import type { Project } from '@/content/projects/schemas';
import type { SpineMaterialParams } from '@/scene/project-books/spine-design';
import {
  asGrainMap,
  createBindingMaterial,
  grainMaps,
} from '@/scene/project-books/binding-material';
import { createStamp } from '@/scene/project-books/stamp';

export interface ProjectBookModelProps {
  title: string;
  binding: Project['spine']['material'];
  spine: SpineMaterialParams;
  isActive: boolean;
  /** The leaf that turns with the cover is plain paper on its back. */
  hasPaperLeaf: boolean;
  /** Receives the binding material so the owner can drive the hover glow. */
  spineMaterialRef: React.RefObject<THREE.MeshStandardMaterial | null>;
}

const BOUND_NODES = [
  'projectBook:cover',
  'projectBook:back',
  'projectBook:spine',
] as const;

// Endpapers are marbled in greys. A pale tint of the cloth ties them to it.
const endpaperTint = (colour: THREE.Color): THREE.Color =>
  colour.clone().multiplyScalar(1.6).lerp(new THREE.Color('#f0e2c8'), 0.3);

const PAPER_LEAF = 'leafPaper';

/**
 * Lays plain paper on the back of the turning leaf, as in a bound book, where
 * only the side that faces the cover is marbled. Returns the new material.
 */
const addPaperLeaf = (root: THREE.Object3D): THREE.Material | null => {
  const leaf = findAssetNode(root, 'leaf');
  const page = findAssetNode(root, 'projectBook:page');
  if (!(leaf instanceof THREE.Mesh) || !(page instanceof THREE.Mesh)) {
    return null;
  }
  root.getObjectByName(PAPER_LEAF)?.removeFromParent();
  const paper = (page.material as THREE.MeshStandardMaterial).clone();
  paper.side = THREE.BackSide;
  const back = leaf.clone();
  back.name = PAPER_LEAF;
  back.userData = {};
  back.material = paper;
  (leaf.material as THREE.Material).side = THREE.FrontSide;
  leaf.parent?.add(back);
  return paper;
};

export const ProjectBookModel = ({
  title,
  binding,
  spine,
  isActive,
  hasPaperLeaf,
  spineMaterialRef,
}: ProjectBookModelProps): React.ReactElement => {
  const { root, clips } = useSceneModel('projectBook');
  const grain = useTexture(grainMaps(binding));

  const made = useMemo(() => {
    asGrainMap(grain.normalMap);
    asGrainMap(grain.detailMap);
    const stamp = createStamp(title, binding);
    const cover = createBindingMaterial(binding, spine, grain, stamp);
    const owned: { dispose: () => void }[] = [stamp, cover];
    for (const name of BOUND_NODES) {
      const node = findAssetNode(root, name);
      if (node instanceof THREE.Mesh) node.material = cover;
    }
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const material = node.material as THREE.MeshStandardMaterial;
      if (material.name !== 'endpaper') return;
      const tinted = material.clone();
      tinted.color = endpaperTint(spine.color);
      node.material = tinted;
      owned.push(tinted);
    });
    const paper = hasPaperLeaf ? addPaperLeaf(root) : null;
    if (paper) owned.push(paper);
    return { cover, owned };
  }, [root, title, binding, spine, grain, hasPaperLeaf]);

  useEffect(() => {
    spineMaterialRef.current = made.cover;
    return () => {
      spineMaterialRef.current = null;
      for (const item of made.owned) item.dispose();
    };
  }, [made, spineMaterialRef]);

  useObjectClips({ root, clips, isActive });

  return <primitive object={root} />;
};

for (const binding of ['cloth', 'leather', 'paper'] as const) {
  useTexture.preload(Object.values(grainMaps(binding)));
}
