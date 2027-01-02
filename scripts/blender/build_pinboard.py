"""Build pinboard.glb: a framed cork board with four pinned cards.

Usage (Blender as a Python module, `pip install bpy`), from the repo root:
  python scripts/blender/build_pinboard.py public/scene/props
  MODEL_DIR=public/scene/props node scripts/asset-pipeline/compress-geometry.mjs

The site prints the cards: `card:commits`, `card:streak`, `card:prs` and
`card:heatmap`, each with a material of the same name and coordinates from 0
to 1 across its face. `pin:<kind>` is the pin above it. The origin is the
middle of the cork's face, and the board's back is .022 m behind it.
"""
import math, os, sys
from kit import *
from book_parts import image, noise, srgb

OUT = sys.argv[-1]
# Both are also in src/scene/background/positions.ts; a test compares them.
SIZE = (1.02, .66); CARD = (.44, .264)
KINDS = {'commits': (-1, 1, 1.3), 'streak': (1, 1, -1.7), 'prs': (-1, -1, -1.1), 'heatmap': (1, -1, .9)}
start(); rng = np.random.default_rng(12); EDGE = .024
wood = walnut(); brass = material('pin', '#c79a4b', .3, 1)
root = empty('pinboard'); W, H = SIZE; iw, ih = W - 2 * EDGE, H - 2 * EDGE
place = {k: (sx * (iw / 4 - .002), sy * (ih / 4 - .002)) for k, (sx, sy, _) in KINDS.items()}

# --- cork: pressed granules, with the shade of each card on it ------------------
nx, ny = 1024, 640; points = rng.random((15000, 2)) * [nx, ny]; tones = rng.normal(1, .2, 15000); best = np.full((ny, nx), 1e9); second = best.copy(); who = np.zeros((ny, nx), int)
for i, (px, py) in enumerate(points):
    x0, x1, y0, y1 = int(max(0, px - 22)), int(min(nx, px + 23)), int(max(0, py - 22)), int(min(ny, py + 23))
    gy, gx = np.mgrid[y0:y1, x0:x1]; d = np.hypot(gx - px, gy - py); b, s = best[y0:y1, x0:x1], second[y0:y1, x0:x1]; win = d < b
    s[:] = np.where(win, b, np.minimum(s, d)); b[:] = np.where(win, d, b); who[y0:y1, x0:x1][win] = i
seam = np.clip((second - best) / 2.2, 0, 1); dark = rng.random(15000) < .09
grain_tone = tones[who] * np.where(dark[who], .5, 1) * (.62 + .38 * seam)
cork = np.array([.42, .235, .105]) * grain_tone[..., None] * (1 + .05 * np.random.default_rng(1).standard_normal((ny, nx)))[..., None]
gy, gx = np.mgrid[0:ny, 0:nx]; wx, wy = (gx / nx - .5) * iw, (gy / ny - .5) * ih
for k, (cx, cy) in place.items():  # light comes from above and the left
    qx, qy = np.abs(wx - cx - .004) - CARD[0] / 2, np.abs(wy - cy + .007) - CARD[1] / 2
    far = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0); cork *= (1 - .6 * np.clip(1 - far / .02, 0, 1) ** 2)[..., None]
rim = np.minimum(iw / 2 - np.abs(wx), ih / 2 - np.abs(wy)); cork *= (1 - .5 * np.clip(1 - rim / .022, 0, 1) ** 2)[..., None]
board = material('cork', '#ffffff', .95, image=image('cork', srgb(cork)))
mesh('pinboard:cork', [(-iw / 2, -ih / 2, 0), (iw / 2, -ih / 2, 0), (iw / 2, ih / 2, 0), (-iw / 2, ih / 2, 0)], [(0, 1, 2, 3)], board, root, outward=False, uv=[(0, 0), (1, 0), (1, 1), (0, 1)])

# --- frame: a moulding with mitred corners ---------------------------------------
section = [(0, -.022), (0, .008), (.003, .0115), (.009, .012), (.014, .009), (.019, .0085), (EDGE, .003), (EDGE, -.002)]  # (inwards, out of the wall)
parts = []
for i, (hx, hy) in enumerate(((W / 2, H / 2), (H / 2, W / 2)) * 2):
    V = [(s * (hx - a), hy - a, z) for s in (-1, 1) for a, z in section]; n = len(section); c, s_ = [(1, 0), (0, 1), (-1, 0), (0, -1)][i]
    V = [(x * c - y * s_, x * s_ + y * c, z) for x, y, z in V]
    F = [(j, n + j, n + j + 1, j + 1) for j in range(n - 1)]
    o = mesh('rail', V, F, wood, root, outward=False, uv=grain(rng, i % 2, (1.2, 2.4)), smooth=25); parts.append(o)
    if sum(p.normal.y * p.area for p in o.data.polygons) > 0: o.data.flip_normals()
join('pinboard:frame', *parts)

# --- cards and pins ---------------------------------------------------------------
for kind, (_, _, turn) in KINDS.items():
    x, y = place[kind]; w, h = CARD; nx_, ny_ = 8, 5; V, F, UV = [], [], []; curl = rng.uniform(.006, .011, 2)
    for j in range(ny_ + 1):
        for i in range(nx_ + 1):
            u, v = i / nx_, j / ny_; down = (1 - v) ** 2.2
            # Held at the top only, paper bows and its lower corners lift.
            V.append(((u - .5) * w, (v - .5) * h, .0022 + .004 * math.sin(math.pi * v) * (1 - v) + down * (curl[0] * (1 - u) ** 3 + curl[1] * u ** 3))); UV.append((u, v))
    for j in range(ny_):
        for i in range(nx_): a = j * (nx_ + 1) + i; F.append((a, a + 1, a + nx_ + 2, a + nx_ + 1))
    o = mesh(f'card:{kind}', V, F, material(f'card:{kind}', '#f0e6d2', .94, both_sides=True), root, (x, y, 0), outward=False, uv=UV, smooth=180); o.rotation_euler = (0, -math.radians(turn), 0)
    lathe(f'pin:{kind}', [(.0024, .001), (.0024, .008), (.0085, .0095), (.0085, .0115), (.0052, .016), (.0078, .025), (.0066, .0285), (0, .0295)], brass, root, (x, y + h / 2 - .018, 0), segments=12, along='z')
print('CARDS', {k: tuple(round(c, 4) for c in v) for k, v in place.items()})
finish(os.path.join(OUT, 'pinboard.glb'))
