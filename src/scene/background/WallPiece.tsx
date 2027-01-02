'use client';

import { useCallback, useEffect, useState } from 'react';
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import { Prop } from '@/scene/Prop';
import type { Dress } from '@/scene/materials/useOwnMaterials';
import { WALL_PIECE_POSITION } from '@/scene/background/positions';

const DEFAULT_AVATAR_FAILOVER =
  'https://avatars.githubusercontent.com/essandhu?size=460';
// Saved into /public by a build script and not committed, so a fresh clone
// does not have it and loads the GitHub address instead.
const LOCAL_AVATAR_PATH = '/scene/avatar.jpg';
// A little of its own light keeps the picture visible at night.
const GLOW = 0.03;

export interface WallPieceProps {
  /** The stable GitHub redirect, used when the saved copy is missing. */
  avatarUrl?: string;
}

const useAvatar = (avatarUrl: string): THREE.Texture | null => {
  const [texture, setTexture] = useState<THREE.Texture | null>(null);

  // Loaded by hand, so that a missing file can fall back to the other address
  // without an error reaching the scene.
  useEffect(() => {
    let cancelled = false;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    const apply = (loaded: THREE.Texture): void => {
      if (cancelled) {
        loaded.dispose();
        return;
      }
      loaded.colorSpace = THREE.SRGBColorSpace;
      loaded.flipY = false;
      loaded.anisotropy = 8;
      setTexture(loaded);
    };
    loader.load(LOCAL_AVATAR_PATH, apply, undefined, () => {
      loader.load(avatarUrl, apply, undefined, () => {
        // The plain mount stays visible.
      });
    });
    return () => {
      cancelled = true;
    };
  }, [avatarUrl]);

  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
};

/** The owner's GitHub picture, framed above the pinboard. */
export const WallPiece = ({
  avatarUrl = DEFAULT_AVATAR_FAILOVER,
}: WallPieceProps = {}): React.ReactElement => {
  const texture = useAvatar(avatarUrl);
  const dress = useCallback<Dress>(
    (material) => {
      if (material.name !== 'avatar' || !texture) return;
      material.color.set('#ffffff');
      material.map = texture;
      material.emissive.set('#ffffff');
      material.emissiveMap = texture;
      material.emissiveIntensity = GLOW;
    },
    [texture],
  );

  return (
    <group position={WALL_PIECE_POSITION}>
      {/* Marks the picture for tests. It cannot be opened. */}
      <Html>
        <div
          data-testid="wall-piece"
          aria-hidden
          style={{ position: 'absolute', width: 0, height: 0, opacity: 0 }}
        />
      </Html>
      <Prop name="pictureFrame" dress={dress} />
    </group>
  );
};
