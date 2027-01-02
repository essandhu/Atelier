'use client';

import { useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { DRACO_DECODER_PATH } from '@/asset/useSceneModel';
import { ModelBoundary } from '@/asset/ModelBoundary';
import { useLightmap } from '@/scene/lighting/Lightmaps';
import {
  BACK_WALL_Z,
  BOOKSHELF,
  DESK,
  DESK_TOP_Y,
  WALL_HEIGHT,
} from '@/scene/room/layout';

const ROOM_MODEL = '/scene/room/room.glb';

// The lightmap already holds the light arriving from all around, so the
// surroundings image must only add reflections to these surfaces. three.js
// would otherwise count that light twice.
const ENVIRONMENT_DIFFUSE =
  'iblIrradiance += getIBLIrradiance( geometryNormal );';

export const withoutEnvironmentDiffuse = (fragmentShader: string): string =>
  fragmentShader.replace(
    '#include <lights_fragment_maps>',
    THREE.ShaderChunk.lights_fragment_maps.replace(ENVIRONMENT_DIFFUSE, ''),
  );

const RoomModel = (): React.ReactElement => {
  const { scene } = useGLTF(ROOM_MODEL, DRACO_DECODER_PATH);
  const baked = useLightmap();

  const { root, materials } = useMemo(() => {
    const materials = new Map<string, THREE.MeshStandardMaterial>();
    const root = scene.clone();
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      node.castShadow = true;
      node.receiveShadow = true;
      const source = node.material as THREE.MeshStandardMaterial;
      let material = materials.get(source.uuid);
      if (!material) {
        material = source.clone();
        material.onBeforeCompile = (shader) => {
          if (!material!.lightMap) return;
          shader.fragmentShader = withoutEnvironmentDiffuse(
            shader.fragmentShader,
          );
        };
        material.customProgramCacheKey = () =>
          material!.lightMap ? 'room-baked' : 'room-unbaked';
        materials.set(source.uuid, material);
      }
      node.material = material;
    });
    return { root, materials: [...materials.values()] };
  }, [scene]);

  useEffect(() => {
    for (const material of materials) {
      material.lightMap = baked?.texture ?? null;
      material.lightMapIntensity = baked?.intensity ?? 0;
      material.needsUpdate = true;
    }
  }, [baked, materials]);

  useEffect(
    () => () => {
      for (const material of materials) material.dispose();
    },
    [materials],
  );

  return <primitive object={root} />;
};

const PLACEHOLDER_WOOD = '#4a3020';

const RoomPlaceholder = (): React.ReactElement => (
  <group>
    <mesh
      position={[
        0,
        DESK_TOP_Y - DESK.thickness / 2,
        (DESK.backZ + DESK.frontZ) / 2,
      ]}
      receiveShadow
    >
      <boxGeometry
        args={[DESK.width, DESK.thickness, DESK.frontZ - DESK.backZ]}
      />
      <meshStandardMaterial color={PLACEHOLDER_WOOD} roughness={0.5} />
    </mesh>
    <mesh position={[1.86, WALL_HEIGHT / 2, BACK_WALL_Z - 0.05]}>
      <boxGeometry args={[4.68, WALL_HEIGHT, 0.1]} />
      <meshStandardMaterial color="#cfc8bb" roughness={0.95} />
    </mesh>
    <mesh position={BOOKSHELF.position}>
      <boxGeometry args={BOOKSHELF.size} />
      <meshStandardMaterial color="#33201a" roughness={0.8} />
    </mesh>
  </group>
);

/** Desk, walls, window frame and bookshelf: everything that never moves. */
export const Room = (): React.ReactElement => (
  <ModelBoundary fallback={<RoomPlaceholder />}>
    <RoomModel />
  </ModelBoundary>
);

useGLTF.preload(ROOM_MODEL, DRACO_DECODER_PATH);
