'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { sceneStore, useSceneStore } from '@/store/scene-store';
import { getMarked, type MarkedBox } from '@/interaction/marker/registry';
import {
  convexHull,
  expand,
  roundedPath,
  type Point,
} from '@/interaction/marker/outline';

const GAP_PX = 7;
const CORNER_PX = 9;
const LABEL_GAP_PX = 12;
const EDGE_PX = 8;

export interface MarkerElements {
  halo: React.RefObject<SVGPathElement | null>;
  ring: React.RefObject<SVGPathElement | null>;
  label: React.RefObject<HTMLDivElement | null>;
}

/** The object to point out: keyboard focus first, then the pointer. */
const useMarkedId = (): string | null =>
  useSceneStore((s) =>
    s.phase === 'closed' ? (s.focusedObject ?? s.hoveredObject) : null,
  );

/**
 * The name label and ring. One pair serves every object, so mouse, keyboard
 * and head tracking all point things out in the same way. It repeats what the
 * focused control already announces, so screen readers skip it.
 */
export const ObjectMarker = ({
  elements,
}: {
  elements: MarkerElements;
}): React.ReactElement => {
  const id = useMarkedId();
  const marked = id ? getMarked(id) : undefined;
  return (
    <div
      aria-hidden="true"
      className="object-marker"
      data-testid="object-marker"
      data-object={marked ? id : undefined}
    >
      {marked ? (
        // Keyed, so each object's marker fades in instead of jumping across.
        <div key={id} className="object-marker-in">
          <svg width="100%" height="100%">
            <path ref={elements.halo} className="object-marker-halo" />
            <path ref={elements.ring} className="object-marker-ring" />
          </svg>
          <div ref={elements.label} className="object-marker-label">
            <span className="object-marker-name">{marked.name}</span>
            <span className="object-marker-kind">{marked.kind}</span>
          </div>
        </div>
      ) : null}
    </div>
  );
};

const corner = new THREE.Vector3();

/** Screen outline of a box that moves with `object`. */
const projectBox = (
  object: THREE.Object3D,
  box: MarkedBox,
  camera: THREE.Camera,
  width: number,
  height: number,
): Point[] => {
  const points: Point[] = [];
  object.updateWorldMatrix(true, false);
  for (let i = 0; i < 8; i += 1) {
    corner
      .set(
        box.centre[0] + (i & 1 ? 0.5 : -0.5) * box.size[0],
        box.centre[1] + (i & 2 ? 0.5 : -0.5) * box.size[1],
        box.centre[2] + (i & 4 ? 0.5 : -0.5) * box.size[2],
      )
      .applyMatrix4(object.matrixWorld)
      .project(camera);
    points.push([
      ((corner.x + 1) / 2) * width,
      ((1 - corner.y) / 2) * height,
    ]);
  }
  return convexHull(points);
};

/** Lives inside the canvas and keeps the marker on its object as it moves. */
export const ObjectMarkerTracker = ({
  elements,
}: {
  elements: MarkerElements;
}): null => {
  const cursor = useRef('');
  useFrame(({ camera, size, gl }) => {
    const { phase, hoveredObject, focusedObject } = sceneStore.getState();
    const pointing = phase === 'closed' && hoveredObject ? 'pointer' : '';
    if (pointing !== cursor.current) {
      cursor.current = pointing;
      gl.domElement.style.cursor = pointing;
    }

    const id = focusedObject ?? hoveredObject;
    const marked = id ? getMarked(id) : undefined;
    const { halo, ring, label } = elements;
    if (!marked || !ring.current || !halo.current || !label.current) return;

    const outlineOf = (box: MarkedBox): Point[] =>
      expand(
        projectBox(marked.object, box, camera, size.width, size.height),
        GAP_PX,
      );
    const outline = outlineOf(marked.ring);
    const path = roundedPath(outline, CORNER_PX);
    halo.current.setAttribute('d', path);
    ring.current.setAttribute('d', path);

    const xs = outline.map((p) => p[0]);
    const ys = (marked.clear ? outlineOf(marked.clear) : outline).map(
      (p) => p[1],
    );
    const { offsetWidth: w, offsetHeight: h } = label.current;
    const middle = (Math.min(...xs) + Math.max(...xs)) / 2;
    const x = THREE.MathUtils.clamp(
      middle - w / 2,
      EDGE_PX,
      Math.max(EDGE_PX, size.width - w - EDGE_PX),
    );
    const above = Math.min(...ys) - LABEL_GAP_PX - h;
    const y = above < EDGE_PX ? Math.max(...ys) + LABEL_GAP_PX : above;
    label.current.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  });
  return null;
};
