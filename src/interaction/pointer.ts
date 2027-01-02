'use client';

import { useCallback } from 'react';
import { choose, targetId, type Target } from '@/interaction/choose';
import { sceneStore } from '@/store/scene-store';

type R3FLike = { stopPropagation: () => void };

export interface PointerHandlers {
  onPointerOver: (e: R3FLike) => void;
  onPointerOut: (e: R3FLike) => void;
  onClick: (e: R3FLike) => void;
}

export const createPointerHandlers = (
  projectOrTarget: string | Target,
): PointerHandlers => {
  const target: Target =
    typeof projectOrTarget === 'string'
      ? { kind: 'project', id: projectOrTarget }
      : projectOrTarget;
  const hoverId = targetId(target);
  return {
    onPointerOver: (e) => {
      e.stopPropagation();
      sceneStore.getState().setHovered(hoverId);
    },
    onPointerOut: (e) => {
      e.stopPropagation();
      sceneStore.getState().setHovered(null);
    },
    onClick: (e) => {
      e.stopPropagation();
      choose(target);
    },
  };
};

export const usePointerMissed = (): (() => void) =>
  useCallback(() => {
    const { phase } = sceneStore.getState();
    if (phase === 'closed' || phase === 'closing') return;
    sceneStore.getState().close();
  }, []);
