'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { ModelBoundary } from '@/asset/ModelBoundary';
import type { Project } from '@/content/projects/schemas';
import { sceneStore, useSceneStore } from '@/store/scene-store';
import { usePrefsStore } from '@/store/prefs-store';
import { createPointerHandlers } from '@/interaction/pointer';
import { createFocusHandlers } from '@/interaction/marker/focus-handlers';
import { registerMarked } from '@/interaction/marker/registry';
import { useDockDriver } from '@/interaction/camera-dock/driver';
import { POSES } from '@/interaction/camera-dock/poses';
import { useDiegeticPresentation } from '@/interaction/camera-dock/presentation';
import { DiegeticSurface } from '@/interaction/camera-dock/DiegeticSurface';
import { useDockPhaseTimers } from '@/interaction/camera-dock/phase-timers';
import { ProjectPanel } from '@/ui/panels/ProjectPanel';
import { HeroBookModel } from '@/scene/hero-book/HeroBookModel';
import { HeroBookPlaceholder } from '@/scene/hero-book/HeroBookPlaceholder';
import { DESK_MAT } from '@/scene/room/layout';
import { ContactShadow } from '@/scene/lighting/ContactShadow';
import {
  HERO_BOOK_POSITION,
  HERO_BOOK_ROTATION,
  HERO_BOOK_SIZE,
  HERO_PAGE,
} from '@/scene/hero-book/positions';

export interface HeroBookProps {
  project: Project;
  tabIndex: number;
}

// Pointed out, the book rises off its rest and leans towards the visitor.
const HOVER_LIFT = 0.012;
const HOVER_LEAN = 0.035;
const HOVER_RATE = 11;
const PAGE_CLEARANCE = 0.0007;

/**
 * The open book at the centre of the desk, which presents the visitor's first
 * case study: this site. Opening it brings the book up to the camera, turns a
 * leaf, and shows the text on the page underneath.
 */
export const HeroBook = ({
  project,
  tabIndex,
}: HeroBookProps): React.ReactElement => {
  const groupRef = useRef<THREE.Group>(null);
  const liftRef = useRef<THREE.Group>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const hover = useRef(0);
  const [bookWidth, , bookDepth] = HERO_BOOK_SIZE;

  const phase = useSceneStore((s) => s.phase);
  const activeId = useSceneStore((s) =>
    s.activePanel?.kind === 'project' ? s.activePanel.id : null,
  );
  const reducedMotion = usePrefsStore((s) => s.reducedMotion);
  const presentation = useDiegeticPresentation();
  const isActive = activeId === project.id;
  const isPointedOut = useSceneStore(
    (s) => (s.focusedObject ?? s.hoveredObject) === project.id,
  );
  const wasActiveRef = useRef(false);

  // <Html transform> mount gate: the diegetic surface only hosts the panel
  // body while (a) this object owns the active panel, (b) the visitor is
  // on the diegetic path, and (c) the dock has arrived at the reading
  // pose. Reduced-motion snaps the dock (driver step = single frame) so
  // the body still mounts, but §11.5 routes reduced-motion to the 2D
  // panel via useDiegeticPresentation — so in practice this branch only
  // lights up when motion is allowed.
  const showDiegeticBody =
    isActive &&
    presentation === 'diegetic' &&
    (phase === 'docked' || phase === 'opening' || phase === 'open');

  // Diegetic path has no PanelFrame to run the `opening → open` and
  // `closing → closed` timers, so this hook fills that gap whenever this
  // object owns the active diegetic panel.
  useDockPhaseTimers(isActive && presentation === 'diegetic');

  // Focus restoration: when the panel closes, return focus to the hero
  // hotspot (mirrors ProjectBook.tsx / SkillsCatalog.tsx). Driven off
  // the scene-store phase so Radix Dialog's own restoration doesn't
  // race with the portal teardown.
  useEffect(() => {
    if (isActive && (phase === 'docked' || phase === 'opening')) {
      wasActiveRef.current = true;
    }
    if (phase === 'closed' && wasActiveRef.current) {
      anchorRef.current?.focus();
      wasActiveRef.current = false;
    }
  }, [phase, isActive]);

  useDockDriver(
    groupRef,
    POSES.heroBook,
    { position: HERO_BOOK_POSITION, rotation: HERO_BOOK_ROTATION },
    reducedMotion,
    isActive,
  );

  useEffect(() => {
    if (!liftRef.current) return;
    return registerMarked(project.id, {
      name: project.title,
      kind: 'Project',
      object: liftRef.current,
      ring: { size: [bookWidth, 0.022, bookDepth], centre: [0, 0.005, 0] },
    });
  }, [project.id, project.title, bookWidth, bookDepth]);

  useFrame((_, delta) => {
    const goal = isPointedOut && phase === 'closed' ? 1 : 0;
    hover.current = THREE.MathUtils.damp(
      hover.current,
      goal,
      HOVER_RATE,
      delta,
    );
    const moved = reducedMotion ? 0 : hover.current;
    liftRef.current?.position.set(0, HOVER_LIFT * moved, 0);
    liftRef.current?.rotation.set(HOVER_LEAN * moved, 0, 0);
  });

  const handlers = useMemo(
    () => createPointerHandlers(project.id),
    [project.id],
  );
  const focusHandlers = useMemo(
    () => createFocusHandlers(project.id),
    [project.id],
  );

  const openPanel = (): void => {
    sceneStore.getState().open({ kind: 'project', id: project.id });
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    openPanel();
  };

  return (
    <>
      <ContactShadow
        at={[HERO_BOOK_POSITION[0], HERO_BOOK_POSITION[2]]}
        y={DESK_MAT.top}
        size={[bookWidth - 0.04, bookDepth - 0.03]}
        yaw={HERO_BOOK_ROTATION[1]}
        lifted={isActive}
      />
      <group
        ref={groupRef}
        position={HERO_BOOK_POSITION}
        rotation={HERO_BOOK_ROTATION}
        name="heroBook"
      >
        <group ref={liftRef}>
          <group {...handlers}>
            <ModelBoundary fallback={<HeroBookPlaceholder />}>
              <HeroBookModel
                project={project}
                isActive={isActive}
                hover={hover}
              />
            </ModelBoundary>
          </group>

          {/* Text to read lies on the flat part of the right page. Its DOM
            faces local +Z, so it is turned to face up out of the page. */}
          <group
            position={HERO_PAGE.centre}
            rotation={[0, 0, -HERO_PAGE.slope]}
          >
            {showDiegeticBody ? (
              <group
                position={[0, PAGE_CLEARANCE, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <DiegeticSurface
                  pose={POSES.heroBook}
                  worldWidth={HERO_PAGE.width}
                >
                  <ProjectPanel
                    project={project}
                    onClose={() => sceneStore.getState().close()}
                  />
                </DiegeticSurface>
              </group>
            ) : null}
          </group>
        </group>

        {/* Hotspot — zero-size DOM anchor that carries testid, tabIndex,
          and keyboard handler. Mirrors the ProjectBook /
          Globe / SkillsCatalog pattern so focus restoration runs off
          the same scene-store phase machine. */}
        <Html center>
          <div
            ref={anchorRef}
            tabIndex={tabIndex}
            role="button"
            aria-haspopup="dialog"
            aria-label={`Open ${project.title}`}
            data-testid="hero-book"
            // Dockable hotspot metadata — read by `interaction/keyboard.ts`
            // `dockableFromFocus()` to route Shift+Enter into the 2D panel
            // form. Without these datasets the Shift+Enter branch is a no-op.
            data-dockable="true"
            data-panel-kind="project"
            data-panel-id={project.id}
            onKeyDown={onKeyDown}
            {...focusHandlers}
            style={{ width: 0, height: 0, opacity: 0 }}
          />
        </Html>
      </group>
    </>
  );
};
