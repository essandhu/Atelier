# Baking the room and its light

`scripts/blender/room.py` builds everything that never moves (desk, walls,
window frame, bookshelf, plant stand) and bakes its light for the four times of
day. No `.blend` file is involved: the script is the source. It runs on a CPU,
with Blender as a Python module.

## Steps

```bash
pip install bpy            # Blender 5.x as a Python module

python scripts/blender/room.py build
MODEL_DIR=public/scene/room node scripts/asset-pipeline/compress-geometry.mjs

for state in morning day evening night; do
  python scripts/blender/room.py bake $state 1536 96
done

pnpm assets:verify
```

To check a lighting change before baking, render the site's camera view with
`python scripts/blender/room.py preview evening out.png`, or bake a rough
version with `bake evening 1024 24`, which takes about half a minute.

## What is baked, and what is live

| Light | Where it comes from |
| :-- | :-- |
| Sky through the window, and every bounce | `public/scene/lightmaps/<state>.webp`, on the second UV channel of `room.glb` |
| Direct sun and lamp | Live lights with shadow maps in `RealTimeLights.tsx` |
| Soft light and reflections on objects that move | `public/scene/lightmaps/<state>.hdr`, the surroundings seen from the desk |
| Darkening under objects that move | `ContactShadow.tsx` |

Direct light stays live so that an object that is picked up takes its shadow
with it.

Each lightmap is stored relative to its own brightest value. The factor that
restores the real brightness is written to `src/scene/room/light-scale.json`,
so commit that file together with the images.

## Changing things

- Positions, sun, sky and lamp values live in `src/scene/room/layout.json`. The
  site and the script both read it, so the live and baked light cannot drift
  apart. Bake again after changing a light value.
- After changing any geometry, run `build` and all four bakes. The lightmap
  layout changes with the geometry, and an old bake would land on the wrong
  surfaces.
- Exposure, bloom and colour grading are in `src/time-of-day/presets.ts` and
  need no baking.
- The pinboard, picture frame and plant are separate models, but they shade the
  wall and floor in the bake. After moving one, change its place in `SHADING` in
  `room.py` and bake again.
