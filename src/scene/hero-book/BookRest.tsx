'use client';

import {
  BOOK_REST,
  HERO_BOOK_POSITION,
  HERO_BOOK_ROTATION,
} from '@/scene/hero-book/positions';

/** The low walnut wedge that tilts the hero book. Stays on the desk. */
export const BookRest = (): React.ReactElement => (
  <group position={HERO_BOOK_POSITION} rotation={HERO_BOOK_ROTATION}>
    <mesh position={BOOK_REST.offset} castShadow receiveShadow>
      <boxGeometry args={BOOK_REST.size} />
      <meshStandardMaterial color="#4a3020" roughness={0.5} />
    </mesh>
  </group>
);
