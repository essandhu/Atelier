'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DESK_TOP_Y } from '@/scene/room/layout';

interface ContactShadowProps {
  /** Centre on the surface, as [x, z] in metres. */
  at: [number, number];
  /** Footprint of the object, as [width, depth] in metres. */
  size: [number, number];
  /** Height of the surface. Defaults to the desk top. */
  y?: number;
  yaw?: number;
  /** Corner radius of the footprint; half the width makes it round. */
  radius?: number;
  opacity?: number;
  /** True while the object is away from its place. The shadow fades out. */
  lifted?: boolean;
}

const SPREAD = 0.045;
const CLEARANCE = 0.0006;
const FADE_PER_SECOND = 4;

const vertexShader = /* glsl */ `
  varying vec2 vPos;
  void main() {
    vPos = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Signed distance to a rounded box, turned into a soft falloff.
const fragmentShader = /* glsl */ `
  uniform vec2 uHalf;
  uniform float uRadius;
  uniform float uSpread;
  uniform float uOpacity;
  varying vec2 vPos;
  void main() {
    vec2 q = abs(vPos) - uHalf + uRadius;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
    float t = clamp(1.0 - d / uSpread, 0.0, 1.0);
    gl_FragColor = vec4(0.0, 0.0, 0.0, uOpacity * t * t * t);
  }
`;

/**
 * The soft darkening where an object meets a surface. The bake cannot hold it
 * for things that move, and the live sun and lamp only cast direct shadows.
 */
export const ContactShadow = ({
  at,
  size,
  y = DESK_TOP_Y,
  yaw = 0,
  radius = 0.006,
  opacity = 0.6,
  lifted = false,
}: ContactShadowProps): React.ReactElement => {
  const ref = useRef<THREE.ShaderMaterial>(null);
  const [width, depth] = size;
  const uniforms = useMemo(
    () => ({
      uHalf: { value: new THREE.Vector2(width / 2, depth / 2) },
      uRadius: { value: radius },
      uSpread: { value: SPREAD },
      uOpacity: { value: opacity },
    }),
    [width, depth, radius, opacity],
  );
  useFrame((_, delta) => {
    const uniform = ref.current?.uniforms['uOpacity'];
    if (!uniform) return;
    const goal = lifted ? 0 : opacity;
    const step = opacity * FADE_PER_SECOND * delta;
    uniform.value += THREE.MathUtils.clamp(goal - uniform.value, -step, step);
  });
  return (
    <group position={[at[0], y + CLEARANCE, at[1]]} rotation={[0, yaw, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={-1}>
        <planeGeometry args={[width + SPREAD * 2, depth + SPREAD * 2]} />
        <shaderMaterial
          ref={ref}
          uniforms={uniforms}
          vertexShader={vertexShader}
          fragmentShader={fragmentShader}
          transparent
          depthWrite={false}
        />
      </mesh>
    </group>
  );
};
