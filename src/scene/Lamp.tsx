'use client';

import { forwardRef, useMemo } from 'react';
import * as THREE from 'three';
import { useResolvedTimeOfDay } from '@/store/time-of-day-store';
import { presets } from '@/time-of-day/presets';
import { getAccent } from '@/ui/controls/accent';
import { LAMP_BULB_POSITION } from '@/scene/lamp/positions';

/** The bulb. The lamp around it is part of the room model. */
export const Lamp = forwardRef<THREE.Mesh>((_, bulbRef) => {
  const accent = useMemo(() => getAccent(), []);
  const state = useResolvedTimeOfDay();

  return (
    <mesh ref={bulbRef} position={LAMP_BULB_POSITION}>
      <sphereGeometry args={[0.026, 24, 16]} />
      <meshStandardMaterial
        color="#fff5e0"
        emissive={accent}
        emissiveIntensity={presets[state].lampEmissionStrength}
      />
    </mesh>
  );
});

Lamp.displayName = 'Lamp';
