'use client';

import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  INTERACTIVE_ASSET_CONTRACTS,
  type InteractiveAssetKind,
} from '@/asset/interactive-asset-contract';

// Self-hosted: the CSP blocks drei's default decoder CDN.
export const DRACO_DECODER_PATH = '/draco/';

/**
 * Find a node by its contract name, such as `projectBook:page`. GLTFLoader
 * strips `:` from `Object3D.name` because animation track paths reserve it,
 * and keeps the authored name in `userData.name`. `getObjectByName` with the
 * contract name therefore never matches.
 */
export const findAssetNode = (
  root: THREE.Object3D,
  name: string,
): THREE.Object3D | null => {
  const sanitized = THREE.PropertyBinding.sanitizeNodeName(name);
  let found: THREE.Object3D | null = null;
  root.traverse((node) => {
    if (found) return;
    if (node.userData['name'] === name || node.name === sanitized) found = node;
  });
  return found;
};

export interface SceneModel {
  root: THREE.Object3D;
  clips: readonly THREE.AnimationClip[];
}

/**
 * Load an interactive asset and return a copy this caller can pose and
 * animate on its own. SkeletonUtils rebinds skinned meshes to the copied
 * bones; `Object3D.clone` would leave every instance on one skeleton.
 */
export const useSceneModel = (kind: InteractiveAssetKind): SceneModel => {
  const { file } = INTERACTIVE_ASSET_CONTRACTS[kind];
  const gltf = useGLTF(`/scene/models/${file}`, DRACO_DECODER_PATH);
  const root = useMemo(() => {
    const copy = SkeletonUtils.clone(gltf.scene);
    copy.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      node.castShadow = true;
      node.receiveShadow = true;
      // Bind-pose bounds go stale once a clip opens the object.
      node.frustumCulled = false;
    });
    return copy;
  }, [gltf.scene]);
  return { root, clips: gltf.animations };
};
