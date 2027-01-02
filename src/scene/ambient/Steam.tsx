'use client';

import { useMemo, useRef } from 'react';
import { Billboard } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ambientAmplitudeFor } from '@/scene/ambient/damping';
import { usePrefsStore } from '@/store/prefs-store';
import { useResolvedTimeOfDay } from '@/store/time-of-day-store';
import type { TimeOfDayState } from '@/time-of-day/types';

// Steam is unlit, so it has to follow the light in the room by hand.
const COLOUR: Record<TimeOfDayState, string> = {
  morning: '#c9d2dd',
  day: '#e6e9ec',
  evening: '#e0b48e',
  night: '#6f625c',
};
const DENSITY: Record<TimeOfDayState, number> = {
  morning: 0.34,
  day: 0.3,
  evening: 0.34,
  night: 0.3,
};
const SIZE: [number, number] = [0.1, 0.19];
const SPEED = 0.16;

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Two thin strands that rise, curl and come apart as they cool.
const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColour;
  uniform float uDensity;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
               mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float strand(vec2 p, float seed, float foot) {
    float y = p.y;
    float sway = (noise(vec2(seed, y * 2.6 - uTime * 1.6)) - 0.5) * 0.62 * y
               + (noise(vec2(seed + 7.0, y * 7.0 - uTime * 2.6)) - 0.5) * 0.16 * y;
    float width = mix(0.035, 0.13, y);
    float d = abs(p.x - foot * (1.0 - 0.5 * y) - sway) / width;
    float body = exp(-d * d * 1.6);
    float torn = smoothstep(0.18, 0.75, noise(vec2(p.x * 7.0 + seed, y * 5.0 - uTime * 3.0)) + 0.34 - 0.3 * y);
    return body * torn * mix(1.0, 0.45, y);
  }
  void main() {
    vec2 p = vec2(vUv.x - 0.5, vUv.y);
    float a = strand(p, 3.1, -0.09) + 0.8 * strand(p, 11.7, 0.1);
    a *= smoothstep(0.0, 0.12, p.y) * smoothstep(1.0, 0.5, p.y) * smoothstep(0.5, 0.36, abs(p.x));
    gl_FragColor = vec4(uColour, clamp(a, 0.0, 1.0) * uDensity);
    // For phones, which draw straight to the screen.
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const Steam = (): React.ReactElement => {
  const state = useResolvedTimeOfDay();
  const reducedMotion = usePrefsStore((s) => s.reducedMotion);
  const ref = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 4 },
      uColour: { value: new THREE.Color(COLOUR[state]) },
      uDensity: { value: DENSITY[state] },
    }),
    [state],
  );
  useFrame((_, delta) => {
    const time = ref.current?.uniforms['uTime'];
    if (time) {
      time.value += ambientAmplitudeFor(reducedMotion, SPEED) * Math.min(delta, 0.1);
    }
  });
  return (
    <Billboard lockX lockZ position={[0, SIZE[1] / 2, 0]}>
      <mesh>
        <planeGeometry args={SIZE} />
        <shaderMaterial
          ref={ref}
          uniforms={uniforms}
          vertexShader={vertexShader}
          fragmentShader={fragmentShader}
          transparent
          depthWrite={false}
        />
      </mesh>
    </Billboard>
  );
};
