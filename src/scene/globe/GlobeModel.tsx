'use client';

import { useMemo, useRef } from 'react';
import { createPortal, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { findAssetNode, useSceneModel } from '@/asset/useSceneModel';
import { locationCoordinates } from '@/content/profile-location';
import { useOwnMaterials, type Dress } from '@/scene/materials/useOwnMaterials';
import { GLOBE_RADIUS, markerCartesian } from '@/scene/globe/positions';
import { getAccent } from '@/ui/controls/accent';

const PIN_LENGTH = 0.011;
const PIN_GLOW = 0.5;
const HOVER_GLOW = 1.2;
const MAP_GLOW = 0.1;

const dress: Dress = (material) => {
  if (material.name !== 'map' || !material.map) return;
  material.map.anisotropy = 8;
  material.emissive.set('#ffe3b8');
  material.emissiveMap = material.map;
  material.emissiveIntensity = 0;
};

export interface GlobeModelProps {
  /** How far the ball has turned, in radians. Read every frame. */
  spin: React.RefObject<number>;
  /** From 0 to 1, how far the globe is pointed out. Read every frame. */
  hover: React.RefObject<number>;
}

export const GlobeModel = ({
  spin,
  hover,
}: GlobeModelProps): React.ReactElement => {
  const { root } = useSceneModel('globe');
  const materials = useOwnMaterials(root, dress);
  const sphere = useMemo(() => findAssetNode(root, 'globe:sphere'), [root]);
  const pinRef = useRef<THREE.MeshStandardMaterial>(null);
  const pin = useMemo(() => {
    const { lat, lon } = locationCoordinates;
    const out = new THREE.Vector3(...markerCartesian(lat, lon, 1));
    return {
      position: out.clone().multiplyScalar(GLOBE_RADIUS),
      quaternion: new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        out,
      ),
    };
  }, []);
  const accent = getAccent();

  useFrame(() => {
    if (sphere) sphere.rotation.y = spin.current;
    if (pinRef.current) {
      pinRef.current.emissiveIntensity = PIN_GLOW + HOVER_GLOW * hover.current;
    }
    const map = materials.get('map');
    if (map) map.emissiveIntensity = MAP_GLOW * hover.current;
  });

  return (
    <>
      <primitive object={root} />
      {/* A map pin that marks the place and turns with the ball. */}
      {sphere
        ? createPortal(
            <group {...pin}>
              <mesh position={[0, PIN_LENGTH / 2, 0]}>
                <cylinderGeometry args={[0.0006, 0.0003, PIN_LENGTH, 6]} />
                <meshStandardMaterial
                  color="#c79a4b"
                  roughness={0.3}
                  metalness={1}
                />
              </mesh>
              <mesh position={[0, PIN_LENGTH, 0]} castShadow>
                <sphereGeometry args={[0.0038, 12, 8]} />
                <meshStandardMaterial
                  ref={pinRef}
                  color={accent}
                  emissive={accent}
                  roughness={0.35}
                />
              </mesh>
            </group>,
            sphere,
          )
        : null}
    </>
  );
};
