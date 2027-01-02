'use client';

import { useMemo, useRef, type ReactNode } from 'react';
import { createPortal, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { findAssetNode, useSceneModel } from '@/asset/useSceneModel';
import { loadSkills } from '@/data/loaders/projects';
import { useObjectClips } from '@/interaction/skinned-motion/useObjectClips';
import { usePrefsStore } from '@/store/prefs-store';
import { useOwnMaterials, type Dress } from '@/scene/materials/useOwnMaterials';
import { printDrawerLabels } from '@/scene/skills/drawer-labels';
import { INDEX_CARD } from '@/scene/skills/positions';

// The paper the text is laid on, so that card and text read as one sheet.
const CARD_GLOW = '#6b5f4c';
const GLOW_RATE = 5;
const DRAWER_PEEK = 0.022;

const dress: Dress = (material) => {
  if (material.name === 'labels') {
    const print = printDrawerLabels(loadSkills());
    material.color.set('#ffffff');
    material.map = print;
    return print;
  }
  if (material.name === 'card') material.emissive.set(CARD_GLOW);
};

export interface SkillsCatalogModelProps {
  isActive: boolean;
  /** From 0 to 1, how far the cabinet is pointed out. Read every frame. */
  hover: React.RefObject<number>;
  /** Rides on the index card, so it rises out of the drawer with it. */
  children: ReactNode;
}

export const SkillsCatalogModel = ({
  isActive,
  hover,
  children,
}: SkillsCatalogModelProps): React.ReactElement => {
  const { root, clips } = useSceneModel('skillsCatalog');
  const materials = useOwnMaterials(root, dress);
  const card = useMemo(() => findAssetNode(root, 'skillsCatalog:card'), [root]);
  // The clips move the drawer itself, so pointing moves a group around it.
  const slide = useMemo(() => {
    const drawer = findAssetNode(root, 'skillsCatalog:drawer');
    if (!drawer?.parent || drawer.parent.name === 'slide') {
      return drawer?.parent ?? null;
    }
    const group = new THREE.Group();
    group.name = 'slide';
    drawer.parent.add(group);
    group.add(drawer);
    return group;
  }, [root]);
  const glow = useRef(0);
  const reducedMotion = usePrefsStore((s) => s.reducedMotion);

  useObjectClips({ root, clips, isActive });

  useFrame((_, delta) => {
    glow.current = THREE.MathUtils.damp(
      glow.current,
      isActive ? 1 : 0,
      GLOW_RATE,
      delta,
    );
    const paper = materials.get('card');
    if (paper) paper.emissiveIntensity = glow.current;
    // Pointed out, the top drawer comes forward a little.
    if (slide) slide.position.z = reducedMotion ? 0 : DRAWER_PEEK * hover.current;
  });

  return (
    <>
      <primitive object={root} />
      {card
        ? createPortal(
            <group
              position={[0, 0.001, -INDEX_CARD.size[1] / 2]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              {children}
            </group>,
            card,
          )
        : null}
    </>
  );
};
