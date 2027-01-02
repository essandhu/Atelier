'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useReturnFocus } from '@/interaction/return-focus';
import { ModelBoundary } from '@/asset/ModelBoundary';
import { SHIPPED_MODELS } from '@/asset/shipped-models';
import { DiegeticSurface } from '@/interaction/camera-dock/DiegeticSurface';
import { ProjectBookModel } from '@/scene/project-books/ProjectBookModel';
import * as THREE from 'three';
import type { Project } from '@/content/projects/schemas';
import { pointedOut, sceneStore, useSceneStore } from '@/store/scene-store';
import { usePrefsStore } from '@/store/prefs-store';
import { createPointerHandlers } from '@/interaction/pointer';
import { createFocusHandlers } from '@/interaction/marker/focus-handlers';
import {
  registerMarked,
  type MarkedObject,
} from '@/interaction/marker/registry';
import { useDockDriver } from '@/interaction/camera-dock/driver';
import { useReadingPose } from '@/interaction/camera-dock/useReadingPose';
import { useDiegeticPresentation } from '@/interaction/camera-dock/presentation';
import { ProjectPanel } from '@/ui/panels/ProjectPanel';
import {
  spineDimensions,
  SPREAD,
  spineMaterialParams,
  type SpineDimensions,
} from '@/scene/project-books/spine-design';
import { getAccent } from '@/ui/controls/accent';
import { durations } from '@/ui/motion/tokens';

// How far a book slides out of the stack when it is pointed out. The stack
// turns the spines to the visitor, so that direction is the book's own -Z.
const HOVER_SLIDE = 0.016;
const HOVER_RATE = 11;
const PULL_Z = 0.03;
const HOVER_GLOW = 0.9;
// Cover flip pivots on the spine edge at z = -halfD (back edge of the
// book's page-width axis) and rotates around world X. Flipping by -π
// lifts the cover up and over, away from the pages (+π would swing it down
// through them). It swings the cover from lying on the top face (closed book) to hanging
// below the spine — pages are visible above where the cover used to be.
const COVER_FLIP = -Math.PI;

export interface ProjectBookProps {
  project: Project;
  /** How many books lie on top of this one. */
  booksAbove: number;
  position: [number, number, number];
  // Euler (radians) that reorients the upright-authored geometry into its
  // flat-stacked world frame. Applied to an inner group INSIDE `dockRef` so
  // the dock driver can write world-space target transforms without the
  // stack rotation warping them — otherwise a world target like
  // `[0.12, 1.3, 1.6]` gets reinterpreted through the rotated parent frame
  // and lands at the bookshelf.
  stackRotation: [number, number, number];
  tabIndex: number;
}

const SPINE_DEPTH = 0.012;

// A book under others shows little more than its spine, so the ring goes
// around that. Its label still clears the top of the stack.
const markedBoxes = (
  { width, height, depth }: SpineDimensions,
  booksAbove: number,
): Pick<MarkedObject, 'ring' | 'clear'> => {
  if (booksAbove === 0) {
    return { ring: { size: [width, height, depth], centre: [0, 0, 0] } };
  }
  return {
    ring: {
      size: [width, height, SPINE_DEPTH],
      centre: [0, 0, (SPINE_DEPTH - depth) / 2],
    },
    clear: {
      size: [width, height * (booksAbove + 1), depth],
      centre: [0, (height * booksAbove) / 2, 0],
    },
  };
};

export const ProjectBook = ({
  project,
  booksAbove,
  position,
  stackRotation,
  tabIndex,
}: ProjectBookProps): React.ReactElement => {
  // `dockRef` is the outermost group — driven by `useDockDriver` when this
  // book owns the active panel. `outerRef` is the book's inner open/hover
  // motion group: separating the two lets the dock translate compose with
  // the book's own pull + face-rotate without either mutation fighting
  // the other for the same transform slot.
  const dockRef = useRef<THREE.Group>(null);
  const outerRef = useRef<THREE.Group>(null);
  const coverPivotRef = useRef<THREE.Group>(null);
  const spineMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const anchorRef = useRef<HTMLDivElement>(null);

  const dims = useMemo(() => spineDimensions(project.spine), [project.spine]);
  const baseSpineParams = useMemo(
    () => spineMaterialParams(project.spine, getAccent()),
    [project.spine],
  );

  // Animation state lives in a ref so useFrame mutates without re-rendering.
  const anim = useRef({
    hover: 0,
    open: 0,
    direction: 'idle' as 'idle' | 'forward' | 'reverse',
  });

  const phase = useSceneStore((s) => s.phase);
  const activeId = useSceneStore((s) =>
    s.activePanel?.kind === 'project' ? s.activePanel.id : null,
  );
  // Sourcing reducedMotion from prefs-store keeps the value reactive to OS
  // toggles (subscribeToReducedMotion bridges matchMedia → store) and matches
  // the single-source-of-truth pattern from Phase 5 Deviation 2.
  const reducedMotion = usePrefsStore((s) => s.reducedMotion);
  const presentation = useDiegeticPresentation();
  const isPointedOut = useSceneStore((s) => pointedOut(s) === project.id);
  const isActive = activeId === project.id;

  // Dock driver on the outermost group — only the active book moves;
  // passive books receive the driver as a no-op (phase stays `closed`
  // for them, which freezes `step()` inside the driver). Home = the
  // passed-in `position` (stack seat), target = the shared project-book
  // dock pose.
  const isPictureBook = Boolean(project.pictures);
  const pose = useReadingPose(isPictureBook ? 'pictureBook' : 'projectBook');
  useDockDriver(
    dockRef,
    pose,
    { position, rotation: stackRotation },
    reducedMotion,
    isActive,
  );

  // Diegetic body gate. Mount the `<Html transform>` on the right page
  // once the dock has settled AND the book has flipped open enough for
  // the page to face the camera (Phase 4 `scene3d` 800 ms cover flip).
  const showDiegeticBody =
    isActive &&
    presentation === 'diegetic' &&
    (phase === 'docked' || phase === 'opening' || phase === 'open');

  const handlers = useMemo(
    () => createPointerHandlers(project.id),
    [project.id],
  );

  const focusHandlers = useMemo(
    () => createFocusHandlers(project.id),
    [project.id],
  );

  useEffect(() => {
    if (!outerRef.current) return;
    return registerMarked(project.id, {
      name: project.title,
      kind: 'Project',
      demo: project.pictures?.demo,
      target: { kind: 'project', id: project.id },
      object: outerRef.current,
      ...markedBoxes(dims, booksAbove),
    });
  }, [project, dims, booksAbove]);

  // A slow device can skip drawing a short phase, so each direction starts from
  // any phase that calls for it.
  useEffect(() => {
    if (isActive && (phase === 'opening' || phase === 'open')) {
      anim.current.direction = 'forward';
    } else if (phase === 'closing' || phase === 'closed') {
      if (anim.current.open > 0) anim.current.direction = 'reverse';
    }
  }, [phase, isActive]);

  useReturnFocus({ kind: 'project', id: project.id }, anchorRef);

  useFrame((_, delta) => {
    const a = anim.current;

    // Settles at the same speed on slow and fast screens.
    const hoverTarget = isPointedOut && phase === 'closed' ? 1 : 0;
    a.hover = THREE.MathUtils.damp(a.hover, hoverTarget, HOVER_RATE, delta);

    // Open animation progress with prefers-reduced-motion shortcut.
    const ms = reducedMotion ? durations.fast : durations.bookOpen;
    const step = (delta * 1000) / ms;

    if (a.direction === 'forward') {
      a.open = Math.min(1, a.open + step);
      if (a.open >= 1) {
        a.direction = 'idle';
        sceneStore.getState().markOpened();
      }
    } else if (a.direction === 'reverse') {
      a.open = Math.max(0, a.open - step);
      if (a.open <= 0) {
        a.direction = 'idle';
        sceneStore.getState().markClosed();
      }
    }

    // `outerRef` is an inner child of the dock-driven group; its writes
    // compose additively with the dock translate. Pointing a book out slides
    // it forward from the stack, and pull-Z nudges it along when opening.
    const outer = outerRef.current;
    if (outer) {
      outer.position.set(
        0,
        0,
        // A book that turns upright would be pulled sideways.
        (isPictureBook ? 0 : PULL_Z * a.open) -
          (reducedMotion ? 0 : HOVER_SLIDE * a.hover),
      );
    }

    const cover = coverPivotRef.current;
    if (cover) {
      // Cover flips around its local X axis (the spine hinge). Reduced
      // motion snaps; normal motion interpolates via `a.open`.
      cover.rotation.x = reducedMotion
        ? COVER_FLIP * (a.direction === 'reverse' ? 0 : 1)
        : COVER_FLIP * a.open;
    }

    const mat = spineMatRef.current;
    if (mat) {
      mat.emissiveIntensity =
        baseSpineParams.emissiveIntensity + HOVER_GLOW * a.hover;
    }
  });

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    sceneStore.getState().open({ kind: 'project', id: project.id });
  };

  const halfD = dims.depth / 2;

  const placeholder = (
    <>
      {/* Pages block (thickest interior). */}
      <mesh castShadow receiveShadow>
        <boxGeometry
          args={[dims.width * 0.9, dims.height * 0.98, dims.depth * 0.95]}
        />
        <meshStandardMaterial color="#f2ead8" roughness={0.95} />
      </mesh>

      {/* Cover pivot at the spine hinge — the −Z edge of the book's
          top face. Rotating around local X swings the cover from
          lying on top of the pages (closed) to hanging behind the
          spine (open), which is the motion a real hardcover makes
          when opened flat on a desk. */}
      <group ref={coverPivotRef} position={[0, 0, -halfD]}>
        <mesh
          castShadow
          receiveShadow
          position={[0, dims.height * 0.5 + 0.001, halfD]}
        >
          <boxGeometry args={[dims.width, dims.height * 0.4, dims.depth]} />
          <meshStandardMaterial
            color={project.spine.color}
            roughness={baseSpineParams.roughness}
            metalness={baseSpineParams.metalness}
          />
        </mesh>
        {/* Spine stripe — sits on the cover's trailing edge (the −Z
            side of the cover as authored, which is the spine). */}
        <mesh position={[0, dims.height * 0.5 + 0.001, 0.001]} castShadow>
          <boxGeometry args={[dims.width * 1.02, dims.height * 0.4, 0.002]} />
          <meshStandardMaterial
            ref={spineMatRef}
            color={project.spine.color}
            roughness={baseSpineParams.roughness}
            metalness={baseSpineParams.metalness}
            emissive={baseSpineParams.emissive}
            emissiveIntensity={baseSpineParams.emissiveIntensity}
          />
        </mesh>
      </group>
    </>
  );

  return (
    <group ref={dockRef} position={position} rotation={stackRotation}>
      <group ref={outerRef}>
        <group {...handlers}>
          {SHIPPED_MODELS.has('projectBook') ? (
            <ModelBoundary fallback={placeholder}>
              <ProjectBookModel
                title={project.title}
                binding={project.spine.material}
                hasPaperLeaf={isPictureBook}
                spine={baseSpineParams}
                isActive={isActive}
                spineMaterialRef={spineMatRef}
              />
            </ModelBoundary>
          ) : (
            placeholder
          )}
        </group>

        {/* Named page-surface group. Origin sits above the pages block on
            the local +Y axis (the book's thickness direction) — the face
            the reader sees once the cover flips out of the way. Its +Y
            normal is the page's outward normal in bind pose, matching
            artist brief §5.3.1 `projectBook:page` semantics. */}
        <group
          name="projectBook:page"
          position={[0, dims.height / 2 + 0.0005, 0]}
        >
          {showDiegeticBody ? (
            <group
              position={[0, 0, isPictureBook ? SPREAD.fold : 0]}
              // Flat on the page. With the spine upright, the top of the text
              // is at one end of it.
              rotation={[-Math.PI / 2, 0, isPictureBook ? -Math.PI / 2 : 0]}
            >
              <DiegeticSurface
                pose={pose}
                worldWidth={isPictureBook ? SPREAD.width : dims.width * 0.95}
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

      <Html center>
        <div
          ref={anchorRef}
          tabIndex={tabIndex}
          role="button"
          aria-haspopup="dialog"
          aria-label={`Open ${project.title}`}
          data-testid={`project-book-${project.id}`}
          // Dockable hotspot metadata — see HeroBook for the rationale.
          data-dockable="true"
          data-panel-kind="project"
          data-panel-id={project.id}
          onKeyDown={onKeyDown}
          {...focusHandlers}
          style={{ width: 0, height: 0, opacity: 0 }}
        />
      </Html>
    </group>
  );
};
