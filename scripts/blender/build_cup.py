"""Build cup.glb: a stoneware coffee cup on its saucer.

Usage (Blender as a Python module, `pip install bpy`), from the repo root:
  python scripts/blender/build_cup.py public/scene/props
  MODEL_DIR=public/scene/props node scripts/asset-pipeline/compress-geometry.mjs

The origin is on the desk, under the middle of the saucer. The coffee's surface
is at the height of the node `cup:coffee`, where the site's steam starts.
"""
import math, os, sys
from kit import *
from book_parts import image, noise, srgb

OUT = sys.argv[-1]
start(); rng = np.random.default_rng(6)
N = 256
# Off-white glaze with iron specks, thinner and browner where it breaks over an edge.
spots = np.zeros((N, N))
for _ in range(150):
    x, y, r = rng.integers(0, N), rng.integers(0, N), rng.uniform(.4, 1.3)
    for j in range(-3, 4):
        for i in range(-3, 4): spots[(y + j) % N, (x + i) % N] += max(0, 1 - math.hypot(i, j) / (r * 1.6)) * .8
tone = 1 + .025 * noise(rng, N, 30, 30)
colour = np.array([.80, .73, .61]) * tone[..., None] * (1 - np.clip(spots, 0, 1)[..., None] * np.array([.55, .68, .8]))
glaze = material('glaze', '#ffffff', .24, image=image('glaze', srgb(colour)))
rim = material('rim', '#8a5a34', .4); clay = material('clay', '#a98b6b', .9)
cc, rr = np.meshgrid(np.linspace(-1, 1, 128), np.linspace(-1, 1, 128)); r = np.hypot(cc, rr)
foam = np.clip((r - .8) / .12, 0, 1) * (1 - .25 * np.clip(noise(rng, 128, 2, 2), -1, 1)) + .3 * np.clip(noise(rng, 128, 9, 9) - .9, 0, 1)
coffee = material('coffee', '#ffffff', .1, image=image('coffee', srgb(np.array([.022, .009, .004]) + foam[..., None] * np.array([.16, .075, .028]))))
root = empty('cup'); around = lambda c, n: (math.atan2(c.x, c.z) / math.tau * 3, math.hypot(c.x, c.z) * 9 + c.y * 9)
S = 32
saucer = [(.030, 0), (.0305, .0022), (.046, .0042), (.0665, .0105), (.0705, .0132), (.0712, .0146)]
lip = [(.0712, .0146), (.0708, .0156), (.0696, .0154)]
dish = [(.0696, .0154), (.064, .0122), (.046, .0068), (.0315, .0052), (.0295, .0042), (0, .0042)]
y0 = .0045
body = [(.0225, y0), (.0235, y0 + .0035), (.029, y0 + .0065), (.0375, y0 + .018), (.0412, y0 + .034), (.0424, y0 + .052), (.0428, y0 + .0625)]
edge = [(.0428, y0 + .0625), (.0425, y0 + .0641), (.0412, y0 + .0645), (.0402, y0 + .0632)]
within = [(.0402, y0 + .0632), (.0392, y0 + .046), (.038, y0 + .03)]
parts = [lathe('part', o, m, root, segments=44 if o[0][0] > .05 or o is saucer else S, uv=around, smooth=50) for o, m in ((saucer, glaze), (lip, rim), (dish, glaze), (body, glaze), (edge, rim), (within, glaze))]
# The handle leaves the cup at the top and comes back below the middle.
path = curve([(.0405, .056, 0), (.050, .0585, 0), (.0605, .0535, 0), (.0625, .042, 0), (.055, .031, 0), (.0395, .026, 0)], 3)
oval = [(.0042 * math.cos(a), .0026 * math.sin(a)) for a in [i * math.tau / 8 for i in range(8)]]
parts.append(sweep('handle', path, oval, glaze, root, up=(0, 1, 0), smooth=70, size=[1.3 if i in (0, len(path) - 1) else 1 for i in range(len(path))], uv=lambda c, n: (c.x * 12, c.y * 12)))
join('cup:body', *parts)
top = y0 + .051
mesh('cup:coffee', [(.0397 * math.cos(a), 0, .0397 * math.sin(a)) for a in [-i * math.tau / 24 for i in range(24)]], [tuple(range(24))], coffee, root, (0, top, 0), outward=False, uv=lambda c, n: (c.x / .0794 + .5, c.z / .0794 + .5))
finish(os.path.join(OUT, 'cup.glb'))
