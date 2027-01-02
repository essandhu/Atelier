import type * as THREE from 'three';
import { groupSkills } from '@/content/skills/grouping';
import type { Skill } from '@/content/skills/schemas';
import {
  cardStock,
  fitFont,
  INK,
  printTexture,
} from '@/scene/materials/print';

export const DRAWERS = 3;
const WIDTH = 1024;
const ROW = 146; // a label is 0.135 m wide and 0.019 m high
const PAPER = '#eadfc8';

/** What each drawer says, top drawer first. The last one holds what is left. */
export const drawerNames = (skills: Skill[]): string[] => {
  const names = groupSkills(skills).map((group) => group.label);
  if (names.length <= DRAWERS) return names;
  return [
    ...names.slice(0, DRAWERS - 1),
    names.slice(DRAWERS - 1).join(', '),
  ];
};

export const printDrawerLabels = (skills: Skill[]): THREE.CanvasTexture =>
  printTexture(WIDTH, ROW * DRAWERS, (ctx) => {
    cardStock(ctx, PAPER, 17);
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    drawerNames(skills).forEach((name, row) => {
      fitFont(ctx, name, WIDTH * 0.9, 128);
      ctx.fillText(name, WIDTH / 2, ROW * (row + 0.5) - 4);
    });
  });
