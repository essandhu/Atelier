'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { ModelBoundary } from '@/asset/ModelBoundary';
import { GlobeModel } from '@/scene/globe/GlobeModel';
import { usePointedOut } from '@/interaction/marker/usePointedOut';
import { useReturnFocus } from '@/interaction/return-focus';
import { sceneStore, useSceneStore } from '@/store/scene-store';
import { prefsStore, usePrefsStore } from '@/store/prefs-store';
import { TAB_ORDER } from '@/interaction/tab-order';
import {
  IDLE_SPIN_RATE,
  impartMomentumFromDrag,
  stepMomentum,
} from '@/scene/globe/momentum';
import {
  GLOBE_POSITION,
  GLOBE_RADIUS,
  GLOBE_STAND_HEIGHT,
  spinShowing,
} from '@/scene/globe/positions';
import { locationCoordinates } from '@/content/profile-location';
import { framingFor } from '@/scene/framing';
import { usePhoneShift } from '@/scene/phone-layout';
import { track } from '@/telemetry/events';

const DECAY = 0.9;
// Browser default click slop is ~5 px (varies by OS/browser). The previous
// 2 px value misclassified casual clicks with normal mouse jitter as drags,
// routing them into the momentum branch (which does NOT open the panel).
const CLICK_THRESHOLD_PX = 5;
const REDUCED_MOTION_DAMPING = 0.1;
const PIXELS_PER_RADIAN_LOCAL = 200;
// The pad that takes drags and clicks, as a share of the globe's size on
// screen. It is a little larger, which gives small screens room for a finger.
// `setPointerCapture` handles the rest: once a drag starts, pointermove keeps
// flowing even when the cursor leaves the pad.
const PAD_SCALE = 1.25;
const MIN_PAD_PX = 64;

const PANEL = { kind: 'globe' } as const;
const MARKED = {
  name: 'Location',
  kind: 'Globe',
  ring: {
    size: [GLOBE_RADIUS * 2, GLOBE_RADIUS + GLOBE_STAND_HEIGHT, GLOBE_RADIUS],
    centre: [0, (GLOBE_RADIUS - GLOBE_STAND_HEIGHT) / 2, 0],
  },
} as const;
const SHOW_RATE = 3.5;

type PointerInfo = {
  pointerId: number | null;
  startX: number;
  startTs: number;
  lastX: number;
  captured: boolean;
  totalRadians: number;
  moved: boolean;
};

/**
 * Interaction is split across two surfaces:
 *
 * - **Drag, click and hover** live on a transparent round pad under drei
 *   `<Html>`, as wide as the globe looks. An R3F mesh `onClick` would be the
 *   usual way, but the pad sits above the canvas: a click that bubbles from it
 *   carries an offset within the pad, so the raycast starts from the wrong
 *   place and never hits the sphere.
 * - **Focus and keyboard** live on a 1×1 anchor at the pad's centre, which the
 *   name label and ring follow.
 * - **Drag-then-click** is suppressed via `lastGestureWasDragRef`; the
 *   browser fires `click` after every pointerup-on-same-element, so drag
 *   would otherwise open the panel on release.
 *
 * While its panel is open the globe turns to show the place it is about.
 */
export const Globe = (): React.ReactElement => {
  const groupRef = useRef<THREE.Group>(null);
  const size = useThree((s) => s.size);
  const aspect = size.width / Math.max(size.height, 1);
  const shift = usePhoneShift();
  const { start, padPx } = useMemo(() => {
    const { fov, position: eye } = framingFor(aspect);
    const at = new THREE.Vector3(...GLOBE_POSITION).add(
      new THREE.Vector3(...shift),
    );
    const distance = at.distanceTo(new THREE.Vector3(...eye));
    const visible = 2 * distance * Math.tan((fov * Math.PI) / 360);
    const across = ((2 * GLOBE_RADIUS) / visible) * size.height;
    return {
      // The first look at the globe shows where the site's owner lives.
      start: spinShowing(locationCoordinates.lon, at.toArray(), eye),
      padPx: Math.round(Math.max(MIN_PAD_PX, across * PAD_SCALE)),
    };
  }, [aspect, size.height, shift]);
  const spinRef = useRef(start);
  const anchorRef = useRef<HTMLDivElement>(null);
  const angularVelocityRef = useRef(IDLE_SPIN_RATE);
  const rotationRef = useRef(0);
  const pointerRef = useRef<PointerInfo>({
    pointerId: null,
    startX: 0,
    startTs: 0,
    lastX: 0,
    captured: false,
    totalRadians: 0,
    moved: false,
  });
  // Set to `true` by onPointerUp when the gesture qualified as a drag, so the
  // R3F mesh onClick that fires right after can skip the panel-open. Reset to
  // `false` after each click cycle.
  const lastGestureWasDragRef = useRef(false);
  const reducedMotionRef = useRef<boolean>(
    prefsStore.getState().reducedMotion,
  );
  const reducedMotion = usePrefsStore((s) => s.reducedMotion);

  const { hover, control } = usePointedOut(PANEL, groupRef, MARKED);
  const isOpen = useSceneStore((s) => s.activePanel?.kind === 'globe');

  useEffect(() => {
    reducedMotionRef.current = prefsStore.getState().reducedMotion;
    return prefsStore.subscribe((s) => {
      reducedMotionRef.current = s.reducedMotion;
    });
  }, []);

  useReturnFocus(PANEL, anchorRef);

  useFrame((_, delta) => {
    const idle = reducedMotionRef.current ? 0 : IDLE_SPIN_RATE;
    angularVelocityRef.current = stepMomentum(
      angularVelocityRef.current,
      delta,
      DECAY,
    );

    // Under reduced motion, any residual velocity (including the seeded
    // IDLE_SPIN_RATE) should settle to zero rather than loop at the floor.
    if (reducedMotionRef.current && Math.abs(angularVelocityRef.current) < IDLE_SPIN_RATE) {
      angularVelocityRef.current = 0;
    }

    const signedFloor = angularVelocityRef.current >= 0 ? idle : -idle;
    const effectiveVelocity =
      Math.abs(angularVelocityRef.current) < idle
        ? signedFloor
        : angularVelocityRef.current;

    if (isOpen) {
      // Take the short way round.
      const turn = Math.PI * 2;
      const nearest = Math.round(rotationRef.current / turn) * turn;
      rotationRef.current = reducedMotionRef.current
        ? nearest
        : THREE.MathUtils.damp(rotationRef.current, nearest, SHOW_RATE, delta);
      angularVelocityRef.current = 0;
    } else if (!pointerRef.current.captured) {
      rotationRef.current += effectiveVelocity * delta;
    }
    spinRef.current = start + rotationRef.current;

    const anchor = anchorRef.current;
    if (anchor) {
      anchor.dataset.globeRotation = rotationRef.current.toFixed(3);
    }
  });

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>): void => {
    // Stop bubbling to R3F's canvas-parent listener so its onPointerMissed
    // doesn't fire on the eventual pointerup and close a panel that the
    // click just opened.
    event.stopPropagation();
    // Route subsequent pointermove/pointerup to this element even when the
    // cursor leaves the 240×240 hotspot. Without capture, fast drags past
    // the hotspot edge drop events until the cursor re-enters — which
    // reads as choppy rotation.
    event.currentTarget.setPointerCapture(event.pointerId);
    pointerRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startTs: performance.now(),
      lastX: event.clientX,
      captured: true,
      totalRadians: 0,
      moved: false,
    };
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>): void => {
    if (!pointerRef.current.captured) return;
    if (pointerRef.current.pointerId !== event.pointerId) return;
    const dx = event.clientX - pointerRef.current.lastX;
    if (dx === 0) return;
    pointerRef.current.lastX = event.clientX;
    const radians = dx / PIXELS_PER_RADIAN_LOCAL;
    rotationRef.current += radians;
    pointerRef.current.totalRadians += radians;
    pointerRef.current.moved = true;
  };

  const finishGesture = (): void => {
    pointerRef.current.captured = false;
    pointerRef.current.pointerId = null;
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>): void => {
    const info = pointerRef.current;
    if (!info.captured) return;
    if (info.pointerId !== event.pointerId) return;

    event.stopPropagation();
    const dx = event.clientX - info.startX;
    const durationMs = Math.max(1, performance.now() - info.startTs);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    finishGesture();

    const wasDrag = info.moved && Math.abs(dx) >= CLICK_THRESHOLD_PX;
    lastGestureWasDragRef.current = wasDrag;

    if (wasDrag) {
      let v = impartMomentumFromDrag(dx, durationMs);
      if (reducedMotionRef.current) v *= REDUCED_MOTION_DAMPING;
      angularVelocityRef.current = v;
      track({
        name: 'globe.spun',
        durationMs,
        totalRadians: info.totalRadians,
      });
    }
  };

  const onClick = (event: React.MouseEvent<HTMLDivElement>): void => {
    event.stopPropagation();
    if (lastGestureWasDragRef.current) {
      lastGestureWasDragRef.current = false;
      return;
    }
    sceneStore.getState().open(PANEL);
  };

  const onPointerOver = (): void => {
    sceneStore.getState().setHovered('globe');
  };

  const onPointerOut = (): void => {
    sceneStore.getState().setHovered(null);
  };

  return (
    <group ref={groupRef} position={GLOBE_POSITION}>
      <group position={[0, -GLOBE_STAND_HEIGHT, 0]}>
        <ModelBoundary
          fallback={
            <mesh position={[0, GLOBE_STAND_HEIGHT, 0]} castShadow>
              <sphereGeometry args={[GLOBE_RADIUS, 32, 24]} />
              <meshStandardMaterial color="#2c4c6e" roughness={0.6} />
            </mesh>
          }
        >
          <GlobeModel spin={spinRef} hover={hover} />
        </ModelBoundary>
      </group>

      <Html center>
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerEnter={onPointerOver}
          onPointerLeave={onPointerOut}
          onClick={onClick}
          style={{
            position: 'relative',
            width: padPx,
            height: padPx,
            borderRadius: '50%',
            cursor: 'grab',
            touchAction: 'none',
          }}
        >
          {/* `pointerEvents: auto` lets a test that clicks the anchor reach
              it; the click then bubbles to the pad. */}
          <div
            ref={anchorRef}
            tabIndex={TAB_ORDER.globe}
            aria-label="Globe — press Enter to open location details"
            data-testid="globe-hotspot"
            data-globe-rotation="0.000"
            data-reduced-motion={reducedMotion ? 'true' : 'false'}
            {...control}
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              width: 1,
              height: 1,
              opacity: 0,
            }}
          />
        </div>
      </Html>
    </group>
  );
};
