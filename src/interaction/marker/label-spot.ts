export interface Edges {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const GAP_PX = 12;
const EDGE_PX = 8;

const clamp = (value: number, max: number): number =>
  Math.max(EDGE_PX, Math.min(value, max - EDGE_PX));

/**
 * Where a label goes so that it does not cover its object: above it, or else
 * on the first side with room for it. With no room anywhere it stays in view
 * and covers what it has to.
 */
export const labelSpot = (
  object: Edges,
  label: { width: number; height: number },
  screen: { width: number; height: number },
): readonly [x: number, y: number] => {
  const { width, height } = label;
  const x = clamp(
    (object.left + object.right - width) / 2,
    screen.width - width,
  );
  const y = clamp(
    (object.top + object.bottom - height) / 2,
    screen.height - height,
  );
  const above = object.top - GAP_PX - height;
  const below = object.bottom + GAP_PX;
  const before = object.left - GAP_PX - width;
  const after = object.right + GAP_PX;
  if (above >= EDGE_PX) return [x, above];
  if (below + height <= screen.height - EDGE_PX) return [x, below];
  if (before >= EDGE_PX) return [before, y];
  if (after + width <= screen.width - EDGE_PX) return [after, y];
  return [x, EDGE_PX];
};
