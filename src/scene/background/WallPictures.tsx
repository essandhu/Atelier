'use client';

import { useCallback, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import type * as THREE from 'three';
import { ModelBoundary } from '@/asset/ModelBoundary';
import { usePropModel } from '@/asset/usePropModel';
import type { PageLink } from '@/interaction/choose';
import { usePointedOutLink } from '@/interaction/marker/usePointedOut';
import { TAB_ORDER } from '@/interaction/tab-order';
import { wallPictures, type WallPicture } from '@/content/wall-pictures';
import {
  WALL_PICTURE_POSITIONS,
  WALL_PICTURE_SIZE,
} from '@/scene/background/positions';
import { useFirstPicture } from '@/scene/background/useFirstPicture';
import { cardStock, INK, printTexture, serif } from '@/scene/materials/print';
import { useOwnMaterials, type Dress } from '@/scene/materials/useOwnMaterials';
import { usePrefsStore } from '@/store/prefs-store';

// A little of its own light keeps a picture visible at night, and pointing it
// out adds more.
const GLOW = 0.03;
const HOVER_GLOW = 0.16;
/** How far a frame comes off the wall when it is pointed out. */
const HOVER_LIFT = 0.012;
const [WIDTH, HEIGHT, DEPTH] = WALL_PICTURE_SIZE;
const INITIALS_PX = 512;

const printInitials = (name: string): THREE.CanvasTexture =>
  printTexture(INITIALS_PX, INITIALS_PX, (ctx) => {
    cardStock(ctx, '#eadfc8', 31);
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = serif(220);
    const initials = name
      .split(' ')
      .map((word) => word[0])
      .join('');
    ctx.fillText(initials, INITIALS_PX / 2, INITIALS_PX / 2 + 12);
  });

const Frame = ({
  addresses,
  ownerName,
  hover,
}: {
  addresses: readonly string[];
  ownerName: string;
  hover: React.RefObject<number>;
}): React.ReactElement => {
  const root = usePropModel('pictureFrame');
  const picture = useFirstPicture(addresses);
  const dress = useCallback<Dress>(
    (material) => {
      if (material.name !== 'avatar') return;
      const initials = picture ? null : printInitials(ownerName);
      const shown = picture ?? initials;
      material.color.set('#ffffff');
      material.map = shown;
      material.emissive.set('#ffffff');
      material.emissiveMap = shown;
      material.emissiveIntensity = GLOW;
      if (initials) return initials;
    },
    [picture, ownerName],
  );
  const materials = useOwnMaterials(root, dress);
  const reducedMotion = usePrefsStore((s) => s.reducedMotion);
  useFrame(() => {
    root.position.z = reducedMotion ? 0 : HOVER_LIFT * hover.current;
    const surface = materials.get('avatar');
    if (surface) {
      surface.emissiveIntensity = GLOW + HOVER_GLOW * hover.current;
    }
  });
  return <primitive object={root} />;
};

const Picture = ({
  picture,
  ownerName,
  liveAddress,
  tabIndex,
}: {
  picture: WallPicture;
  ownerName: string;
  /** Where the picture is published, for when the saved copy is missing. */
  liveAddress?: string;
  tabIndex: number;
}): React.ReactElement => {
  const { id, name, href, image } = picture;
  const groupRef = useRef<THREE.Group>(null);
  const link = useMemo<PageLink>(() => ({ kind: 'link', id, href }), [id, href]);
  const described = useMemo(
    () =>
      ({
        name,
        kind: 'Opens in a new tab',
        ring: { size: [WIDTH, HEIGHT, DEPTH], centre: [0, 0, DEPTH / 2] },
      }) as const,
    [name],
  );
  const addresses = useMemo(
    () => (liveAddress ? [image, liveAddress] : [image]),
    [image, liveAddress],
  );
  const { hover, handlers, control } = usePointedOutLink(
    link,
    groupRef,
    described,
  );

  return (
    <group ref={groupRef} position={WALL_PICTURE_POSITIONS[id]}>
      <group {...handlers}>
        <ModelBoundary fallback={null}>
          <Frame addresses={addresses} ownerName={ownerName} hover={hover} />
        </ModelBoundary>
      </group>
      <Html center>
        <a
          {...control}
          tabIndex={tabIndex}
          aria-label={`${ownerName} on ${name}, opens in a new tab`}
          data-testid={`wall-picture-${id}`}
          style={{ display: 'block', width: 0, height: 0, opacity: 0 }}
        />
      </Html>
    </group>
  );
};

/** The owner's profile pictures, framed above the pinboard. Each is a link. */
export const WallPictures = ({
  ownerName,
  githubAvatar,
}: {
  ownerName: string;
  githubAvatar: string;
}): React.ReactElement => (
  <>
    {wallPictures.map((picture, i) => (
      <Picture
        key={picture.id}
        picture={picture}
        ownerName={ownerName}
        liveAddress={picture.id === 'github' ? githubAvatar : undefined}
        tabIndex={TAB_ORDER.wallPictureStart + i}
      />
    ))}
  </>
);
