# Scene Assets

This directory holds the geometry, textures, and lightmaps that the
`<Scene>` composition root loads at runtime. Each file is
built by a script in `scripts/blender/`; only the compressed outputs ship
here.

## Compression pipeline

```bash
# Compress everything from staging dir into public/scene/.
pnpm assets:build

# Verify the committed scene fits the 15MB budget (one lightmap counted).
pnpm assets:verify
```

`scripts/asset-pipeline/compress-textures.mjs` classifies by filename:

| Filename pattern | Encoder | Notes |
|---|---|---|
| `*-normal.*`, `*normal*.*` | UASTC | preserves vector accuracy |
| everything else (`*-albedo*`, `*-roughness*`, `*-ao*`, lightmaps) | ETC1S | smallest size |

`scripts/asset-pipeline/compress-geometry.mjs` Draco-compresses GLBs.

## Budget

Hard gate: total of `public/scene/**` plus a 2MB reserve for one
lightmap **must not exceed 15MB** (`verify-budgets.mjs`). CI fails the
PR otherwise.

## What ships here

- `room/room.glb`, `lightmaps/<state>.webp` and `lightmaps/<state>.hdr`: built
  by `scripts/blender/room.py`. See `scripts/bake-lightmaps.md`.
- `models/<object>.glb`: one file per interactive object, each built by a
  script in `scripts/blender/`.
- `props/<name>.glb`: objects that only decorate or frame something: cup, pen,
  plant, pinboard and picture frame. Also built by scripts in
  `scripts/blender/`, and compressed with
  `MODEL_DIR=public/scene/props node scripts/asset-pipeline/compress-geometry.mjs`.
- `view/<state>.webp`: the blurred view outside the window, made from a CC0
  panorama by `scripts/blender/window_view.py`.
- `textures/<material>/`: small WebP maps made from CC0 scans by
  `scripts/blender/textures.py`. Sources are listed in `CREDITS.md`.

If a file fails to load, the scene shows simple placeholder shapes instead.
