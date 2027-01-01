'use client';

import { HERO_BOOK_SIZE, heroPageTilt } from '@/scene/hero-book/positions';

const COVER_THICKNESS = 0.006;
const PAGE_THICKNESS = 0.0015;
const SPINE_WIDTH = 0.012;

/** Stands in while the model loads, and if it cannot load. */
export const HeroBookPlaceholder = (): React.ReactElement => {
  const [width, , depth] = HERO_BOOK_SIZE;
  const pageWidth = (width - SPINE_WIDTH) / 2;
  return (
    <>
      <mesh position={[0, -COVER_THICKNESS / 2, 0]} receiveShadow castShadow>
        <boxGeometry args={[width, COVER_THICKNESS, depth]} />
        <meshStandardMaterial color="#3a2015" roughness={0.55} />
      </mesh>
      {(['left', 'right'] as const).map((side) => {
        const out = side === 'left' ? -1 : 1;
        return (
          <group
            key={side}
            position={[(out * SPINE_WIDTH) / 2, 0, 0]}
            rotation={[0, 0, heroPageTilt(side)]}
          >
            <mesh position={[(out * pageWidth) / 2, 0, 0]} receiveShadow>
              <boxGeometry args={[pageWidth, PAGE_THICKNESS, depth - 0.01]} />
              <meshStandardMaterial color="#f2ead8" roughness={0.9} />
            </mesh>
          </group>
        );
      })}
    </>
  );
};
