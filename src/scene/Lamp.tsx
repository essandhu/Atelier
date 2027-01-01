'use client';

import { forwardRef, useMemo } from 'react';
import * as THREE from 'three';
import { useResolvedTimeOfDay } from '@/store/time-of-day-store';
import { presets } from '@/time-of-day/presets';
import { getAccent } from '@/ui/controls/accent';
import { LAMP_BASE_POSITION, LAMP_BULB_POSITION } from '@/scene/lamp/positions';
import { LAMP_LIGHT_COLOR } from '@/scene/lighting/RealTimeLights';

const BRASS = { color: '#8a6a3a', roughness: 0.35, metalness: 0.85 } as const;
const SHADE_HEIGHT = 0.13;
const POST_HEIGHT = 0.605;

// The base position is the point on the desk; everything hangs off it.
const bulbOffset: [number, number, number] = [
  LAMP_BULB_POSITION[0] - LAMP_BASE_POSITION[0],
  LAMP_BULB_POSITION[1] - LAMP_BASE_POSITION[1],
  LAMP_BULB_POSITION[2] - LAMP_BASE_POSITION[2],
];

export const Lamp = forwardRef<THREE.Mesh>((_, bulbRef) => {
  const accent = useMemo(() => getAccent(), []);
  const state = useResolvedTimeOfDay();
  const glow = presets[state].lampEmissionStrength;

  return (
    <group position={LAMP_BASE_POSITION}>
      <mesh position={[0, 0.01, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.095, 0.1, 0.02, 24]} />
        <meshStandardMaterial {...BRASS} />
      </mesh>

      <mesh position={[0, POST_HEIGHT / 2, 0]} castShadow>
        <cylinderGeometry args={[0.008, 0.008, POST_HEIGHT, 16]} />
        <meshStandardMaterial {...BRASS} />
      </mesh>

      {/* Arm from the top of the post to the shade. */}
      <mesh
        position={[0, POST_HEIGHT, bulbOffset[2] / 2]}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow
      >
        <cylinderGeometry args={[0.006, 0.006, bulbOffset[2] + 0.02, 12]} />
        <meshStandardMaterial {...BRASS} />
      </mesh>

      {/* Shade: a truncated cone, open at the bottom, around the bulb. */}
      <group position={[bulbOffset[0], bulbOffset[1] + 0.03, bulbOffset[2]]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.05, 0.12, SHADE_HEIGHT, 24, 1, true]} />
          <meshStandardMaterial {...BRASS} />
        </mesh>
        <mesh>
          <cylinderGeometry
            args={[0.045, 0.114, SHADE_HEIGHT - 0.008, 24, 1, true]}
          />
          <meshStandardMaterial
            color="#e8d6b8"
            side={THREE.BackSide}
            emissive={LAMP_LIGHT_COLOR}
            emissiveIntensity={glow * 0.08}
            roughness={0.8}
          />
        </mesh>
        <mesh position={[0, SHADE_HEIGHT / 2, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.05, 0.004, 24]} />
          <meshStandardMaterial {...BRASS} />
        </mesh>
      </group>

      <mesh ref={bulbRef} position={bulbOffset}>
        <sphereGeometry args={[0.026, 24, 16]} />
        <meshStandardMaterial
          color="#fff5e0"
          emissive={accent}
          emissiveIntensity={glow}
        />
      </mesh>
    </group>
  );
});

Lamp.displayName = 'Lamp';
