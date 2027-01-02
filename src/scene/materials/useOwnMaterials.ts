import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useWalnut } from '@/scene/materials/walnut';

/** Changes one material, and may return what it made for it, to clean up. */
export type Dress = (
  material: THREE.MeshStandardMaterial,
) => { dispose: () => void } | void;

/**
 * Gives a loaded model its own copy of each material, so that changing one
 * does not change every copy of the model. Wood gets the scanned walnut, and
 * `dress` can change the rest by name. Returns the materials by name.
 */
export const useOwnMaterials = (
  root: THREE.Object3D,
  dress?: Dress,
): ReadonlyMap<string, THREE.MeshStandardMaterial> => {
  const dressWalnut = useWalnut();
  const made = useMemo(() => {
    const byName = new Map<string, THREE.MeshStandardMaterial>();
    const owned: { dispose: () => void }[] = [];
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const source = (node.userData['source'] ??=
        node.material) as THREE.MeshStandardMaterial;
      let material = byName.get(source.name);
      if (!material) {
        material = source.clone();
        if (source.name === 'walnut') dressWalnut(material);
        const extra = dress?.(material);
        if (extra) owned.push(extra);
        byName.set(source.name, material);
        owned.push(material);
      }
      node.material = material;
    });
    return { byName, owned };
  }, [root, dress, dressWalnut]);

  useEffect(
    () => () => {
      for (const item of made.owned) item.dispose();
    },
    [made],
  );
  return made.byName;
};
