'use client';

import { useEffect, useState } from 'react';
import * as THREE from 'three';

/**
 * The first of these addresses that loads, as a texture for a model's own
 * coordinates. Loaded by hand, so that a missing file moves on to the next
 * address without an error reaching the scene. Null until one has loaded.
 *
 * `addresses` must keep its identity between renders.
 */
export const useFirstPicture = (
  addresses: readonly string[],
): THREE.Texture | null => {
  const [texture, setTexture] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    let isCancelled = false;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    const tryFrom = (index: number): void => {
      const address = addresses[index];
      if (isCancelled || !address) return;
      loader.load(
        address,
        (loaded) => {
          if (isCancelled) {
            loaded.dispose();
            return;
          }
          loaded.colorSpace = THREE.SRGBColorSpace;
          loaded.flipY = false;
          loaded.anisotropy = 8;
          setTexture(loaded);
        },
        undefined,
        () => tryFrom(index + 1),
      );
    };
    tryFrom(0);
    return () => {
      isCancelled = true;
    };
  }, [addresses]);

  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
};
