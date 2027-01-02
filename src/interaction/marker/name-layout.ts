/** A name tag: the point it belongs to, and its size, in pixels. */
export interface Tag {
  x: number;
  y: number;
  width: number;
  height: number;
}

const GAP = 5;

/**
 * Places tags centred on their points without overlaps, inside the window.
 * Tags are taken from the top of the screen down, and one that would cover an
 * earlier tag moves to just below it, so a stack of books keeps its order.
 * Returns the top left corner of each.
 */
export const placeTags = (
  tags: readonly Tag[],
  width: number,
  height: number,
  edge = 8,
): [number, number][] => {
  const clamp = (v: number, high: number): number =>
    Math.max(edge, Math.min(v, Math.max(edge, high)));
  const spots = tags.map(
    (t) =>
      [
        clamp(t.x - t.width / 2, width - t.width - edge),
        clamp(t.y - t.height / 2, height - t.height - edge),
      ] as [number, number],
  );
  const order = spots.map((_, i) => i).sort((a, b) => spots[a]![1] - spots[b]![1]);
  order.forEach((i, rank) => {
    const spot = spots[i]!;
    const tag = tags[i]!;
    const placed = order
      .slice(0, rank)
      .filter((j) => {
        const other = spots[j]!;
        return (
          spot[0] < other[0] + tags[j]!.width + GAP &&
          other[0] < spot[0] + tag.width + GAP
        );
      })
      .sort((a, b) => spots[a]![1] - spots[b]![1]);
    for (const j of placed) {
      const top = spots[j]![1];
      if (spot[1] < top + tags[j]!.height + GAP && top < spot[1] + tag.height + GAP) {
        spot[1] = top + tags[j]!.height + GAP;
      }
    }
  });
  return spots;
};
