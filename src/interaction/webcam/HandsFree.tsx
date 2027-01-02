'use client';

import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { choose } from '@/interaction/choose';
import { listMarked } from '@/interaction/marker/registry';
import { projectBox } from '@/interaction/marker/project-box';
import {
  createHandsFree,
  pointerOnScreen,
  type Place,
  type Spot,
} from '@/interaction/webcam/hands-free';
import { headStore } from '@/store/head-store';
import { prefsStore } from '@/store/prefs-store';
import { sceneStore } from '@/store/scene-store';

/**
 * What the head can choose. Links to other sites are left out: browsers only
 * open a new tab for a click, a tap or a key.
 */
const panelObjects = () =>
  listMarked().filter(([, { target }]) => target.kind !== 'link');

const deskSpots = (
  camera: THREE.Camera,
  width: number,
  height: number,
): Spot[] =>
  panelObjects().map(([id, { object, ring }]) => {
    const box = projectBox(object, ring, camera, width, height);
    const xs = box.map((p) => p[0]);
    const ys = box.map((p) => p[1]);
    return {
      id,
      left: Math.min(...xs),
      right: Math.max(...xs),
      top: Math.min(...ys),
      bottom: Math.max(...ys),
    };
  });

type Targets = Partial<Record<'left' | 'right', HTMLElement>>;

/** What the head can press now by turning to a side, on a page or the intro. */
const findTargets = (): Targets => {
  const found: Targets = {};
  for (const side of ['left', 'right'] as const) {
    const target = document.querySelector<HTMLElement>(
      `[data-head-target][data-head-side="${side}"]`,
    );
    if (target) found[side] = target;
  }
  return found;
};

const nameOf = (target: HTMLElement | undefined): string | undefined =>
  target?.dataset.headTarget;

const placeFor = (targets: Targets, spots: () => Spot[]): Place => {
  const { phase } = sceneStore.getState();
  const page: Place = {
    kind: 'page',
    left: nameOf(targets.left),
    right: nameOf(targets.right),
  };
  const isShown = Boolean(targets.left ?? targets.right);
  if (phase === 'open' && isShown) return page;
  if (phase !== 'closed') return { kind: 'busy' };
  if (prefsStore.getState().hasSeenIntro)
    return { kind: 'desk', spots: spots() };
  return isShown ? page : { kind: 'busy' };
};

/**
 * Lets the head choose, open, scroll and close. Lives inside the canvas,
 * because it needs to know where the objects are on the screen.
 */
export const HandsFree = ({
  dot,
}: {
  dot: React.RefObject<HTMLDivElement | null>;
}): null => {
  const step = useRef(createHandsFree());
  const scrollRest = useRef(0);
  const shownOn = useRef<HTMLElement | null>(null);

  const showHold = (target: HTMLElement | null, progress: number): void => {
    if (shownOn.current && shownOn.current !== target) {
      shownOn.current.removeAttribute('data-head-chosen');
      shownOn.current.style.removeProperty('--head-fill');
    }
    shownOn.current = target;
    target?.setAttribute('data-head-chosen', 'true');
    target?.style.setProperty('--head-fill', `${progress}`);
  };

  useEffect(
    () => () => {
      showHold(null, 0);
      sceneStore.getState().setHeadObject(null);
      headStore.getState().setProgress(0);
    },
    [],
  );

  useFrame(({ camera, size, clock }, delta) => {
    const { pointer, setProgress } = headStore.getState();
    const { setHeadObject, headObject, close } = sceneStore.getState();
    const targets = findTargets();
    const place = placeFor(targets, () =>
      deskSpots(camera, size.width, size.height),
    );
    const now = step.current(pointer, place, clock.elapsedTime);
    const target =
      place.kind === 'page' && now.chosen
        ? [targets.left, targets.right].find((t) => nameOf(t) === now.chosen)
        : undefined;

    const object = place.kind === 'desk' ? now.chosen : null;
    if (object !== headObject) setHeadObject(object);
    setProgress(now.isConfirmed ? 0 : now.progress);
    showHold(target ?? null, now.progress);

    if (dot.current) {
      const isShown = pointer !== null && place.kind === 'desk';
      dot.current.hidden = !isShown;
      if (isShown && place.spots.length > 0) {
        const [x, y] = pointerOnScreen(pointer, place.spots);
        dot.current.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      }
    }

    if (now.scroll !== 0) {
      // Scroll positions are whole pixels, so the rest is kept for later.
      scrollRest.current += now.scroll * Math.min(delta, 0.1);
      const whole = Math.trunc(scrollRest.current);
      scrollRest.current -= whole;
      document.querySelector('[data-head-scroll]')?.scrollBy(0, whole);
    } else {
      scrollRest.current = 0;
    }

    if (!now.isConfirmed) return;
    if (place.kind === 'desk') {
      const chosen = listMarked().find(([id]) => id === now.chosen);
      if (chosen) choose(chosen[1].target);
    } else if (now.chosen === 'close') {
      close();
    } else {
      target?.click();
    }
  });
  return null;
};
