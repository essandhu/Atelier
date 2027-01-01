'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { useSceneModel } from '@/asset/useSceneModel';
import { useObjectClips } from '@/interaction/skinned-motion/useObjectClips';
import type { Project } from '@/content/projects/schemas';
import { useRibbonSway } from '@/scene/hero-book/ribbon-sway';
import {
  PAGE_NAMES,
  printPage,
  type PageName,
} from '@/scene/hero-book/printed-pages';
import {
  asGrainMap,
  createBindingMaterial,
  grainMaps,
} from '@/scene/project-books/binding-material';
import { spineMaterialParams } from '@/scene/project-books/spine-design';
import { createStamp } from '@/scene/project-books/stamp';
import { getAccent } from '@/ui/controls/accent';

export interface HeroBookModelProps {
  project: Project;
  isActive: boolean;
  /** From 0 to 1, how far the book is pointed out. Read every frame. */
  hover: React.RefObject<number>;
}

const isPage = (name: string): name is PageName =>
  (PAGE_NAMES as readonly string[]).includes(name);

// Pointed out, the pages catch a little more light. Open, they are as bright
// as the text laid over them, so the two read as one sheet of paper.
const PAGE_GLOW = 0.1;
const READING_GLOW = 1.6;
const READING_SHADE = 0.5;
const GLOW_RATE = 5;
const GLOW_COLOUR = '#ffe3b8';

export const HeroBookModel = ({
  project,
  isActive,
  hover,
}: HeroBookModelProps): React.ReactElement => {
  const { root, clips } = useSceneModel('heroBook');
  const grain = useTexture(grainMaps(project.spine.material));

  const made = useMemo(() => {
    asGrainMap(grain.normalMap);
    asGrainMap(grain.detailMap);
    const stamp = createStamp(project.title, project.spine.material);
    const binding = createBindingMaterial(
      project.spine.material,
      spineMaterialParams(project.spine, getAccent()),
      grain,
      stamp,
    );
    const owned: { dispose: () => void }[] = [stamp, binding];
    const pages: THREE.MeshStandardMaterial[] = [];
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const source = node.material as THREE.MeshStandardMaterial;
      if (source.name === 'binding') {
        node.material = binding;
      } else if (source.name === 'ribbon') {
        const ribbon = source.clone();
        ribbon.color.set(getAccent());
        node.material = ribbon;
        owned.push(ribbon);
      } else if (isPage(source.name)) {
        const map = printPage(source.name, project);
        const page = source.clone();
        page.color.set('#ffffff');
        page.map = map;
        page.emissive.set(GLOW_COLOUR);
        page.emissiveMap = map;
        page.emissiveIntensity = 0;
        node.material = page;
        pages.push(page);
        owned.push(page, map);
      }
    });
    return { owned, pages };
  }, [root, project, grain]);

  useEffect(
    () => () => {
      for (const item of made.owned) item.dispose();
    },
    [made],
  );

  useObjectClips({ root, clips, isActive });
  useRibbonSway(root);

  const reading = useRef(0);
  useFrame((_, delta) => {
    reading.current = THREE.MathUtils.damp(
      reading.current,
      isActive ? 1 : 0,
      GLOW_RATE,
      delta,
    );
    for (const page of made.pages) {
      page.emissiveIntensity =
        PAGE_GLOW * hover.current + READING_GLOW * reading.current;
      page.color.setScalar(1 - READING_SHADE * reading.current);
    }
  });

  return <primitive object={root} />;
};
