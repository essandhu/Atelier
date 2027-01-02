'use client';

import { useRef } from 'react';
import { Html } from '@react-three/drei';
import type * as THREE from 'three';
import { ModelBoundary } from '@/asset/ModelBoundary';
import { useReturnFocus } from '@/interaction/return-focus';
import { sceneStore, useSceneStore } from '@/store/scene-store';
import { usePrefsStore } from '@/store/prefs-store';
import { TAB_ORDER } from '@/interaction/tab-order';
import { DiegeticSurface } from '@/interaction/camera-dock/DiegeticSurface';
import { useDockDriver } from '@/interaction/camera-dock/driver';
import { useReadingPose } from '@/interaction/camera-dock/useReadingPose';
import { useDiegeticPresentation } from '@/interaction/camera-dock/presentation';
import { useDockPhaseTimers } from '@/interaction/camera-dock/phase-timers';
import { usePointedOut } from '@/interaction/marker/usePointedOut';
import { ContactShadow } from '@/scene/lighting/ContactShadow';
import { SkillsCatalogPanel } from '@/ui/panels/SkillsCatalogPanel';
import { SkillsCatalogModel } from '@/scene/skills/SkillsCatalogModel';
import {
  INDEX_CARD,
  SKILLS_CATALOG_POSITION,
  SKILLS_CATALOG_ROTATION,
  SKILLS_CATALOG_SIZE,
} from '@/scene/skills/positions';

const PANEL = { kind: 'skills' } as const;
const [WIDTH, HEIGHT, DEPTH] = SKILLS_CATALOG_SIZE;
const MARKED = {
  name: 'Skills',
  kind: 'Card catalogue',
  ring: { size: [WIDTH, HEIGHT, DEPTH], centre: [0, HEIGHT / 2, 0] },
} as const;
const HOME = {
  position: SKILLS_CATALOG_POSITION,
  rotation: SKILLS_CATALOG_ROTATION,
};
const PLACEHOLDER_WOOD = '#4a3020';

/**
 * A small library card catalogue with a drawer for each group of skills.
 * Opening it brings it up to the camera, slides out the top drawer, and stands
 * up an index card with the whole list.
 */
export const SkillsCatalog = (): React.ReactElement => {
  const groupRef = useRef<THREE.Group>(null);
  const anchorRef = useRef<HTMLDivElement>(null);

  const phase = useSceneStore((s) => s.phase);
  const isActive = useSceneStore((s) => s.activePanel?.kind === 'skills');
  const reducedMotion = usePrefsStore((s) => s.reducedMotion);
  const presentation = useDiegeticPresentation();
  const { hover, handlers, control } = usePointedOut(PANEL, groupRef, MARKED);
  useReturnFocus(PANEL, anchorRef);
  const pose = useReadingPose('skillsCatalog');
  useDockDriver(groupRef, pose, HOME, reducedMotion, isActive);

  const isOnObject = isActive && presentation === 'diegetic';
  // No PanelFrame runs the phase timers when the text is on the card.
  useDockPhaseTimers(isOnObject);
  const page =
    isOnObject &&
    (phase === 'docked' || phase === 'opening' || phase === 'open') ? (
      <DiegeticSurface
        pose={pose}
        worldWidth={INDEX_CARD.size[0]}
      >
        <SkillsCatalogPanel onClose={() => sceneStore.getState().close()} />
      </DiegeticSurface>
    ) : null;

  const placeholder = (
    <>
      <mesh position={[0, HEIGHT / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[WIDTH, HEIGHT, DEPTH]} />
        <meshStandardMaterial color={PLACEHOLDER_WOOD} roughness={0.6} />
      </mesh>
      <group position={INDEX_CARD.centreWhenOpen}>{page}</group>
    </>
  );

  return (
    <>
      <ContactShadow
        at={[SKILLS_CATALOG_POSITION[0], SKILLS_CATALOG_POSITION[2]]}
        size={[WIDTH, DEPTH]}
        yaw={SKILLS_CATALOG_ROTATION[1]}
        lifted={isActive}
      />
      <group ref={groupRef} {...HOME} name="skillsCatalog">
        <group {...handlers}>
          <ModelBoundary fallback={placeholder}>
            <SkillsCatalogModel isActive={isActive} hover={hover}>
              {page}
            </SkillsCatalogModel>
          </ModelBoundary>
        </group>
        <Html center>
          <div
            ref={anchorRef}
            tabIndex={TAB_ORDER.skillsCatalog}
            aria-label="Skills catalog — press Enter to open"
            data-testid="skills-catalog-hotspot"
            data-dockable="true"
            data-panel-kind="skills"
            {...control}
            style={{ width: 0, height: 0, opacity: 0 }}
          />
        </Html>
      </group>
    </>
  );
};
