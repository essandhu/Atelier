// drei's `<Html transform>` divides the DOM by `400 / distanceFactor`, and
// distanceFactor defaults to 10, so content renders 40x smaller than its
// parent group's scale implies. At 400, 1 CSS px is exactly 1 local unit, so
// `scale={worldWidth / domWidth}` on the parent fits the DOM to the mesh.
export const HTML_UNIT_DISTANCE_FACTOR = 400;
