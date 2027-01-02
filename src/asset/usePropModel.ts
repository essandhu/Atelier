'use client';

import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { DRACO_DECODER_PATH } from '@/asset/useSceneModel';

/** Objects that are only looked at, or whose parts the site moves itself. */
export const PROPS = [
  'cup',
  'pen',
  'pictureFrame',
  'pinboard',
  'plant',
] as const;
export type PropName = (typeof PROPS)[number];

const fileOf = (name: PropName): string => `/scene/props/${name}.glb`;

/** Loads a prop and returns a copy this caller can change. */
export const usePropModel = (name: PropName): THREE.Object3D => {
  const { scene } = useGLTF(fileOf(name), DRACO_DECODER_PATH);
  return useMemo(() => {
    const copy = scene.clone();
    copy.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      node.castShadow = true;
      node.receiveShadow = true;
    });
    return copy;
  }, [scene]);
};

for (const name of PROPS) useGLTF.preload(fileOf(name), DRACO_DECODER_PATH);
