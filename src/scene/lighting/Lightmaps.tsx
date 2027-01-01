'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { lightmapIntensity } from '@/scene/room/layout';
import { presets } from '@/time-of-day/presets';
import type { TimeOfDayState } from '@/time-of-day/types';

/**
 * Baked light for one time of day, made by `scripts/blender/room.py`.
 * `texture` is the soft light on the room and desk. The matching
 * surroundings image lights and reflects in everything that can move.
 */
export interface BakedLight {
  texture: THREE.Texture;
  intensity: number;
}

const LightmapContext = createContext<BakedLight | null>(null);

export const useLightmap = (): BakedLight | null => useContext(LightmapContext);

export interface LightmapsProps {
  state: TimeOfDayState;
  children?: React.ReactNode;
}

interface Loaded extends BakedLight {
  environment: THREE.DataTexture;
}

const load = async (state: TimeOfDayState): Promise<Loaded> => {
  const [texture, environment] = await Promise.all([
    new THREE.TextureLoader().loadAsync(presets[state].lightmap),
    new RGBELoader().loadAsync(presets[state].environment),
  ]);
  texture.colorSpace = THREE.SRGBColorSpace;
  // glTF texture coordinates start at the top left.
  texture.flipY = false;
  texture.channel = 1;
  texture.anisotropy = 4;
  environment.mapping = THREE.EquirectangularReflectionMapping;
  return { texture, environment, intensity: lightmapIntensity(state) };
};

export const Lightmaps = ({
  state,
  children,
}: LightmapsProps): React.ReactElement => {
  const scene = useThree((s) => s.scene);
  const [baked, setBaked] = useState<Loaded | null>(null);

  // The previous bake stays up until the next one has arrived, so changing
  // the time of day never flashes through the unbaked fallback.
  useEffect(() => {
    let cancelled = false;
    load(state).then(
      (next) => {
        if (cancelled) {
          next.texture.dispose();
          next.environment.dispose();
          return;
        }
        setBaked(next);
      },
      (error: unknown) => {
        console.warn(`[Lightmaps] no baked light for ${state}`, error);
        if (!cancelled) setBaked(null);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [state]);

  useEffect(() => {
    if (!baked) return;
    scene.environment = baked.environment;
    return () => {
      scene.environment = null;
      baked.texture.dispose();
      baked.environment.dispose();
    };
  }, [baked, scene]);

  return (
    <LightmapContext.Provider value={baked}>
      {children}
    </LightmapContext.Provider>
  );
};
