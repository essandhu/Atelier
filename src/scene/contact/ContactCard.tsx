'use client';

import { useCallback, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import type * as THREE from 'three';
import { ModelBoundary } from '@/asset/ModelBoundary';
import { useSceneModel } from '@/asset/useSceneModel';
import { useReturnFocus } from '@/interaction/return-focus';
import type { Profile } from '@/content/profile';
import { sceneStore, useSceneStore } from '@/store/scene-store';
import { usePrefsStore } from '@/store/prefs-store';
import { DiegeticSurface } from '@/interaction/camera-dock/DiegeticSurface';
import { useDockDriver } from '@/interaction/camera-dock/driver';
import { useReadingPose } from '@/interaction/camera-dock/useReadingPose';
import { useDiegeticPresentation } from '@/interaction/camera-dock/presentation';
import { useDockPhaseTimers } from '@/interaction/camera-dock/phase-timers';
import { usePointedOut } from '@/interaction/marker/usePointedOut';
import { useObjectClips } from '@/interaction/skinned-motion/useObjectClips';
import { ContactShadow } from '@/scene/lighting/ContactShadow';
import { useOwnMaterials, type Dress } from '@/scene/materials/useOwnMaterials';
import { ContactPanel } from '@/ui/panels/ContactPanel';
import { printContactCard } from '@/scene/contact/printed-card';
import {
  CONTACT_CARD_POSITION,
  CONTACT_CARD_ROTATION,
  CONTACT_CARD_SIZE,
} from '@/scene/ambient/positions';
import { DESK_MAT } from '@/scene/room/layout';

export interface ContactCardProps {
  profile: Profile;
  tabIndex: number;
}

const PANEL = { kind: 'contact' } as const;
const [WIDTH, THICKNESS, DEPTH] = CONTACT_CARD_SIZE;
const MARKED = {
  name: 'Contact',
  kind: 'Card',
  ring: { size: [WIDTH, THICKNESS, DEPTH], centre: [0, -THICKNESS / 2, 0] },
} as const;
const HOME = {
  position: CONTACT_CARD_POSITION,
  rotation: CONTACT_CARD_ROTATION,
};
// Pointed out, the far edge of the card tips up towards the visitor.
const HOVER_TIP = 0.2;
const TEXT_CLEARANCE = 0.0005;

const Model = ({
  profile,
  isActive,
}: {
  profile: Profile;
  isActive: boolean;
}): React.ReactElement => {
  const { root, clips } = useSceneModel('contactCard');
  const dress = useCallback<Dress>(
    (material) => {
      if (material.name !== 'front') return;
      const print = printContactCard(profile);
      material.color.set('#ffffff');
      material.map = print;
      return print;
    },
    [profile],
  );
  useOwnMaterials(root, dress);
  useObjectClips({ root, clips, isActive });
  return <primitive object={root} />;
};

/**
 * A thick letterpress card at the front of the desk (brief §5.3). Opening it
 * lifts it up to the camera and shows the contact details on its face.
 */
export const ContactCard = ({
  profile,
  tabIndex,
}: ContactCardProps): React.ReactElement => {
  const groupRef = useRef<THREE.Group>(null);
  const tipRef = useRef<THREE.Group>(null);
  const anchorRef = useRef<HTMLDivElement>(null);

  const phase = useSceneStore((s) => s.phase);
  const isActive = useSceneStore((s) => s.activePanel?.kind === 'contact');
  const reducedMotion = usePrefsStore((s) => s.reducedMotion);
  const presentation = useDiegeticPresentation();
  const { hover, handlers, control } = usePointedOut(PANEL, groupRef, MARKED);
  useReturnFocus(PANEL, anchorRef);
  const pose = useReadingPose('contactCard');
  useDockDriver(groupRef, pose, HOME, reducedMotion, isActive);

  const isOnObject = isActive && presentation === 'diegetic';
  // No PanelFrame runs the phase timers when the text is on the card.
  useDockPhaseTimers(isOnObject);
  const showPage =
    isOnObject &&
    (phase === 'docked' || phase === 'opening' || phase === 'open');

  useFrame(() => {
    const tip = tipRef.current;
    if (tip) tip.rotation.x = reducedMotion ? 0 : HOVER_TIP * hover.current;
  });

  return (
    <>
      <ContactShadow
        at={[CONTACT_CARD_POSITION[0], CONTACT_CARD_POSITION[2]]}
        y={DESK_MAT.top}
        size={[WIDTH - 0.006, DEPTH - 0.006]}
        yaw={CONTACT_CARD_ROTATION[1]}
        opacity={0.35}
        lifted={isActive}
      />
      <group ref={groupRef} {...HOME} name="contactCard">
        {/* Tips about the near edge, which stays on the desk. */}
        <group ref={tipRef} position={[0, 0, DEPTH / 2]}>
          <group position={[0, 0, -DEPTH / 2]} {...handlers}>
            <ModelBoundary
              fallback={
                <mesh position={[0, -THICKNESS / 2, 0]}>
                  <boxGeometry args={[WIDTH, THICKNESS, DEPTH]} />
                  <meshStandardMaterial color="#f2ead8" roughness={0.95} />
                </mesh>
              }
            >
              <Model profile={profile} isActive={isActive} />
            </ModelBoundary>
            {/* Invisible, larger than the card: on a phone the card itself is
                only about 25 px wide, too small to tap reliably. */}
            <mesh visible={false}>
              <boxGeometry args={[WIDTH * 1.7, 0.02, DEPTH * 1.3]} />
            </mesh>
          </group>
        </group>

        {showPage ? (
          <group
            position={[0, TEXT_CLEARANCE, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <DiegeticSurface pose={pose} worldWidth={WIDTH}>
              <ContactPanel
                profile={profile}
                onClose={() => sceneStore.getState().close()}
              />
            </DiegeticSurface>
          </group>
        ) : null}

        <Html center>
          <div
            ref={anchorRef}
            tabIndex={tabIndex}
            aria-label={`Contact ${profile.name} — press Enter to open`}
            data-testid="contact-card"
            // Dockable hotspot metadata — see HeroBook for the rationale.
            data-dockable="true"
            data-panel-kind="contact"
            {...control}
            style={{ width: 0, height: 0, opacity: 0 }}
          />
        </Html>
      </group>
    </>
  );
};
