'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import type * as THREE from 'three';
import { ModelBoundary } from '@/asset/ModelBoundary';
import { usePropModel } from '@/asset/usePropModel';
import { findAssetNode } from '@/asset/useSceneModel';
import { useReturnFocus } from '@/interaction/return-focus';
import { HTML_UNIT_DISTANCE_FACTOR } from '@/interaction/camera-dock/html-scale';
import { usePointedOut } from '@/interaction/marker/usePointedOut';
import { TAB_ORDER } from '@/interaction/tab-order';
import type { ActivityStats, ContributionDay } from '@/data/github/types';
import {
  PINBOARD_CARD_OFFSET,
  PINBOARD_CARD_SIZE,
  PINBOARD_POSITION,
  PINBOARD_SIZE,
} from '@/scene/background/positions';
import {
  buildPinboardCards,
  resolvePulseKinds,
  safeSessionStorage,
  type PinboardCardKind,
  type PinboardCardModel,
} from '@/scene/background/pinboard-cards';
import { printPinboardCard } from '@/scene/background/printed-cards';
import { useOwnMaterials, type Dress } from '@/scene/materials/useOwnMaterials';
import { usePrefsStore } from '@/store/prefs-store';

const PANEL = { kind: 'events' } as const;
const [WIDTH, HEIGHT, DEPTH] = PINBOARD_SIZE;
const [CARD_WIDTH, CARD_HEIGHT] = PINBOARD_CARD_SIZE;
const MARKED = {
  name: 'GitHub activity',
  kind: 'Pinboard',
  ring: { size: [WIDTH, HEIGHT, DEPTH], centre: [0, 0, 0] },
} as const;
const CARD_DOM_WIDTH = 440;
// Pointed out, the cards swing a little on their pins and catch more light.
const SWING = 0.022;
const SWING_LIFT = 0.006;
const HOVER_GLOW = 0.16;

interface CardsProps {
  cards: PinboardCardModel[];
  contributions: ContributionDay[];
  pulses: ReadonlySet<PinboardCardKind>;
}

const Board = ({
  cards,
  contributions,
  pulses,
  hover,
}: CardsProps & { hover: React.RefObject<number> }): React.ReactElement => {
  const root = usePropModel('pinboard');
  const reducedMotion = usePrefsStore((s) => s.reducedMotion);
  const dress = useCallback<Dress>(
    (material) => {
      const card = cards.find((c) => material.name === `card:${c.kind}`);
      if (!card) return;
      const print = printPinboardCard(
        card,
        contributions,
        pulses.has(card.kind),
      );
      material.color.set('#ffffff');
      material.map = print;
      material.emissive.set('#ffe3b8');
      material.emissiveMap = print;
      material.emissiveIntensity = 0;
      return print;
    },
    [cards, contributions, pulses],
  );
  const materials = useOwnMaterials(root, dress);
  const sheets = useMemo(
    () =>
      cards.flatMap((card) => {
        const node = findAssetNode(root, `card:${card.kind}`);
        return node ? [{ node, turn: node.rotation.z }] : [];
      }),
    [cards, root],
  );

  useFrame(() => {
    const moved = reducedMotion ? 0 : hover.current;
    for (const { node, turn } of sheets) {
      node.rotation.z = turn - Math.sign(turn) * SWING * moved;
      node.position.z = SWING_LIFT * moved;
    }
    for (const [name, material] of materials) {
      if (name.startsWith('card:')) {
        material.emissiveIntensity = HOVER_GLOW * hover.current;
      }
    }
  });

  return <primitive object={root} />;
};

/** The same facts for screen readers, and a tooltip, over each printed card. */
const CardText = ({
  card,
  isNew,
}: {
  card: PinboardCardModel;
  isNew: boolean;
}): React.ReactElement => (
  <group
    position={[
      card.side[0] * PINBOARD_CARD_OFFSET[0],
      card.side[1] * PINBOARD_CARD_OFFSET[1],
      0,
    ]}
    scale={CARD_WIDTH / CARD_DOM_WIDTH}
  >
    <Html
      transform
      occlude={false}
      pointerEvents="none"
      distanceFactor={HTML_UNIT_DISTANCE_FACTOR}
    >
      <div
        data-testid={`pinboard-card-${card.kind}`}
        data-pulse={isNew ? 'true' : 'false'}
        role="img"
        aria-label={isNew ? `${card.tooltip}, new since your last visit` : card.tooltip}
        title={card.tooltip}
        style={{
          width: CARD_DOM_WIDTH,
          height: (CARD_DOM_WIDTH * CARD_HEIGHT) / CARD_WIDTH,
        }}
      />
    </Html>
  </group>
);

export interface PinboardProps {
  stats: ActivityStats;
  contributions: ContributionDay[];
}

/**
 * A cork board with the last 90 days on GitHub on four cards, large enough to
 * read from the desk. Opening it shows the list of recent events.
 */
export const Pinboard = ({
  stats,
  contributions,
}: PinboardProps): React.ReactElement => {
  const groupRef = useRef<THREE.Group>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const cards = useMemo(() => buildPinboardCards(stats), [stats]);
  const [pulses, setPulses] = useState<ReadonlySet<PinboardCardKind>>(
    () => new Set(),
  );
  const isCompared = useRef(false);

  // After mounting, and once: writing to storage during a render would count
  // React's repeated development render as another visit.
  useEffect(() => {
    if (isCompared.current) return;
    isCompared.current = true;
    const changed = resolvePulseKinds(stats, safeSessionStorage());
    if (changed.size > 0) setPulses(changed);
  }, [stats]);

  const { hover, handlers, control } = usePointedOut(PANEL, groupRef, MARKED);
  useReturnFocus(PANEL, anchorRef);

  return (
    <group ref={groupRef} position={PINBOARD_POSITION}>
      <group {...handlers}>
        <ModelBoundary
          fallback={
            <mesh>
              <boxGeometry args={[WIDTH, HEIGHT, DEPTH]} />
              <meshStandardMaterial color="#8a6a42" roughness={0.95} />
            </mesh>
          }
        >
          <Board
            cards={cards}
            contributions={contributions}
            pulses={pulses}
            hover={hover}
          />
        </ModelBoundary>
      </group>

      {cards.map((card) => (
        <CardText key={card.kind} card={card} isNew={pulses.has(card.kind)} />
      ))}

      <Html center>
        <div
          ref={anchorRef}
          tabIndex={TAB_ORDER.pinboard}
          aria-label="Open recent GitHub activity (live pinboard)"
          data-testid="pinboard-hotspot"
          {...control}
          style={{ width: 0, height: 0, opacity: 0 }}
        />
      </Html>
    </group>
  );
};
