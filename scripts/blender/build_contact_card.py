"""Build contactCard.glb: a thick letterpress card with gilded edges.

Usage (Blender as a Python module, `pip install bpy`), from the repo root:
  python scripts/blender/build_contact_card.py public/scene/models
  node scripts/asset-pipeline/compress-geometry.mjs

The site prints the front (material `front`), whose coordinates run 0 to 1
across the card as it is read. The origin is the middle of the front. `open`
tips the card up by its near edge, as a finger would, and lets it settle flat.
"""
import math, os, sys
from kit import *

OUT = sys.argv[-1]
W, D, THICK, R = .1, .15, .0026, .0035
start()
front = material('front', '#f1e8d6', .93); back = material('back', '#e9dfca', .95); gilt = material('gilt', '#b98f45', .35, 1)
root = empty('contactCard')
k = 5; ring = [(sx * (W / 2 - R) + R * math.cos(a), sz * (D / 2 - R) + R * math.sin(a)) for sx, sz, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)) for a in [math.radians(a0 + 90 * i / k) for i in range(k + 1)]]
n = len(ring); e = .0004; shrink = lambda f: [(x * (1 - 2 * f / W), z * (1 - 2 * f / D)) for x, z in ring]
page = lambda c, _: (c.x / W + .5, .5 - c.z / D)
top = mesh('front', [(x, 0, z) for x, z in shrink(e)], [tuple(range(n))[::-1]], front, root, outward=False, uv=page)
under = mesh('back', [(x, -THICK, z) for x, z in shrink(e)], [tuple(range(n))], back, root, outward=False, uv=page)
V = [(x, y, z) for r, y in ((shrink(e), 0), (ring, -e), (ring, e - THICK), (shrink(e), -THICK)) for x, z in r]
edge = mesh('edge', V, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(3) for i in range(n)], gilt, root, outward=False, smooth=25)
face = join('contactCard:face', top, under, edge)
bump = lambda t: math.sin(math.pi * min(1, max(0, t))) ** 2
clips({face: lambda t: ((0, .006 * bump(t), 0), .16 * bump(t) - .03 * bump((t - .55) / .45))}, .7, .45)
finish(os.path.join(OUT, 'contactCard.glb'))
