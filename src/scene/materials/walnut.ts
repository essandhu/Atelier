import { useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';

const WALNUT = {
  map: '/scene/textures/walnut/albedo.webp',
  normalMap: '/scene/textures/walnut/normal.webp',
  armMap: '/scene/textures/walnut/arm.webp',
};
const RELIEF = 1.4;
// Oil leaves a softer sheen than varnish. A full-strength reflection of the
// window greys the wood at midday.
const REFLECTION = 0.7;

/** Repeat a scan across a surface, laid out the way Blender exports UVs. */
export const asTilingMap = (texture: THREE.Texture, colour = false): void => {
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.flipY = false;
  // The desk is seen at a shallow angle, where the grain would blur away.
  texture.anisotropy = 8;
  if (colour) texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
};

/** Gives a model's material named `walnut` the scanned wood. */
export type DressWalnut = (material: THREE.MeshStandardMaterial) => void;

/** One scan serves the desk and every other wooden thing in the room. */
export const useWalnut = (): DressWalnut => {
  const walnut = useTexture(WALNUT);
  return useMemo(() => {
    asTilingMap(walnut.map, true);
    asTilingMap(walnut.normalMap);
    asTilingMap(walnut.armMap);
    return (material) => {
      material.color.set('#ffffff');
      material.map = walnut.map;
      material.normalMap = walnut.normalMap;
      material.normalScale.set(RELIEF, -RELIEF);
      material.roughnessMap = walnut.armMap;
      material.roughness = 1;
      material.envMapIntensity = REFLECTION;
    };
  }, [walnut]);
};

useTexture.preload(Object.values(WALNUT));
