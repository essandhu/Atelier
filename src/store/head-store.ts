import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';
import type { Pointer } from '@/interaction/webcam/parallax';

export type HeadStatus =
  | 'off'
  /** The tracker is loading. */
  | 'starting'
  /** The camera is on, but shows no face. */
  | 'looking'
  /** A face is seen, and its resting position is being learnt. */
  | 'settling'
  | 'tracking'
  | 'failed';

export interface HeadState {
  status: HeadStatus;
  pointer: Pointer | null;
  /** 0 to 1, how long the head has held still on something. */
  progress: number;
  /** An open page has others before or after it, to turn to. */
  turnsPages: boolean;
  setTurnsPages: (turnsPages: boolean) => void;
  setStatus: (status: HeadStatus) => void;
  /** Called for each picture, so read `pointer` outside React. */
  setPointer: (pointer: Pointer | null) => void;
  setProgress: (progress: number) => void;
}

export const headStore = createStore<HeadState>((set, get) => ({
  status: 'off',
  pointer: null,
  progress: 0,
  turnsPages: false,
  setTurnsPages: (turnsPages) => set({ turnsPages }),
  setStatus: (status) => {
    if (get().status === status) return;
    set(status === 'tracking' ? { status } : { status, pointer: null });
  },
  setPointer: (pointer) => set({ pointer }),
  setProgress: (progress) => {
    if (get().progress !== progress) set({ progress });
  },
}));

export const useHeadStore = <T>(selector: (s: HeadState) => T): T =>
  useStore(headStore, selector);
