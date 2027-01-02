'use client';

import { useEffect, useMemo } from 'react';
import { useGLTF, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { DRACO_DECODER_PATH } from '@/asset/useSceneModel';
import { ModelBoundary } from '@/asset/ModelBoundary';
import { useResolvedTimeOfDay } from '@/store/time-of-day-store';
import { presets } from '@/time-of-day/presets';
import { asTilingMap, useWalnut } from '@/scene/materials/walnut';
import { useLightmap } from '@/scene/lighting/Lightmaps';
import {
  BACK_WALL_Z,
  BOOKSHELF,
  DESK,
  DESK_TOP_Y,
  LAMP_COLOR,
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

// On the outline of a shape, smoothing samples a little beyond its edge. There
// the baked light belongs to something else and highlights flare up, which
// shows as a dotted line. Sampling inside the edge avoids both.
export const sampleInsideEdges = (shader: string): string =>
  shader.replace(
    /#include <(uv_pars_vertex|uv_pars_fragment|normal_pars_vertex|normal_pars_fragment)>/g,
    (_, name: keyof typeof THREE.ShaderChunk) =>
      THREE.ShaderChunk[name].replace(
        /varying (vec2 vLightMapUv|vec3 vNormal);/,
        'centroid varying $1;',
      ),
  );

// The desk mat and the curtains. Their colour comes from the model, so they
// only need relief and gloss.
const LEATHER = {
  normalMap: '/scene/textures/leather/normal.webp',
  detailMap: '/scene/textures/leather/detail.webp',
};
const LINEN = {
  normalMap: '/scene/textures/cloth/normal.webp',
  detailMap: '/scene/textures/cloth/detail.webp',
};
// One picture holds the spine of every book on the shelves. `bookshelf.py`
// paints it.
const BINDINGS = {
  map: '/scene/textures/spines/albedo.webp',
  normalMap: '/scene/textures/spines/normal.webp',
  armMap: '/scene/textures/spines/arm.webp',
};
// The surroundings image knows nothing of the shelves, so without this the
// window would be reflected by wood and leather that cannot see it.
const SHELF_REFLECTION = 0.12;
// Light from the bulb on the white inside of the lampshade.
const SHADE_GLOW = 0.08;

const RoomModel = (): React.ReactElement => {
  const { scene } = useGLTF(ROOM_MODEL, DRACO_DECODER_PATH);
  const dressWalnut = useWalnut();
  const leather = useTexture(LEATHER);
  const linen = useTexture(LINEN);
  const bindings = useTexture(BINDINGS);
  const baked = useLightmap();
  const glow = presets[useResolvedTimeOfDay()].lampEmissionStrength;

  const { root, materials } = useMemo(() => {
    for (const scan of [leather, linen]) {
      asTilingMap(scan.normalMap);
      asTilingMap(scan.detailMap);
    }
    asTilingMap(bindings.map, true);
    asTilingMap(bindings.normalMap);
    asTilingMap(bindings.armMap);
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
        if (source.name === 'walnut' || source.name === 'shelving') {
          dressWalnut(material);
        }
        if (source.name === 'shelving' || source.name === 'bindings') {
          material.envMapIntensity = SHELF_REFLECTION;
        }
        const scan = { leather, linen }[source.name];
        if (scan) {
          material.normalMap = scan.normalMap;
          material.normalScale.set(1, -1);
          // Roughness is read from the green channel, where the scan keeps it.
          material.roughnessMap = scan.detailMap;
          material.roughness = 1;
        }
        if (source.name === 'bindings') {
          material.color.set('#ffffff');
          material.map = bindings.map;
          material.normalMap = bindings.normalMap;
          material.normalScale.set(1, -1);
          material.roughnessMap = bindings.armMap;
          material.roughness = 1;
          material.metalnessMap = bindings.armMap;
          material.metalness = 1;
        }
        if (source.name === 'enamel') {
          material.emissive.set(LAMP_COLOR);
          // The lining sits just inside the shade. Where it is seen edge-on,
          // rounding can bring it to the front as a row of bright dots.
          material.polygonOffset = true;
          material.polygonOffsetFactor = 2;
          material.polygonOffsetUnits = 2;
        }
        // The far side of the thin lampshade and its stem would glint along
        // their outlines.
        if (['brass', 'enamel', 'shade'].includes(source.name)) {
          material.side = THREE.FrontSide;
        }
        material.onBeforeCompile = (shader) => {
          shader.vertexShader = sampleInsideEdges(shader.vertexShader);
          shader.fragmentShader = sampleInsideEdges(shader.fragmentShader);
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
  }, [scene, dressWalnut, leather, linen, bindings]);

  useEffect(() => {
    for (const material of materials) {
      if (material.name === 'enamel') {
        material.emissiveIntensity = glow * SHADE_GLOW;
      }
    }
  }, [glow, materials]);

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

/** Desk, lamp, walls, window frame, curtains and shelves: all that never moves. */
export const Room = (): React.ReactElement => (
  <ModelBoundary fallback={<RoomPlaceholder />}>
    <RoomModel />
  </ModelBoundary>
);

useGLTF.preload(ROOM_MODEL, DRACO_DECODER_PATH);
for (const maps of [LEATHER, LINEN, BINDINGS]) {
  useTexture.preload(Object.values(maps));
}
