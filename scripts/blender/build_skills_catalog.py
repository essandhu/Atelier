"""Build skillsCatalog.glb: a small card catalogue with three drawers.

Usage (Blender as a Python module, `pip install bpy`), from the repo root:
  python scripts/blender/build_skills_catalog.py public/scene/models
  node scripts/asset-pipeline/compress-geometry.mjs

`open` slides the top drawer out and swings its index card up until it stands
on the drawer front, facing the visitor. That card is where the site puts the
text. `close` puts it back.

The site prints the brass-framed labels (material `labels`: three rows, the top
drawer's first) and swaps `walnut` for its scanned maps. The origin is under the
middle of the cabinet.
"""
import math, os, sys
from kit import *

OUT = sys.argv[-1]
W, H, D = .30, .17, .19
CARD = (.264, .168)            # width and height of the index card
SLIDE = .125
start(); rng = np.random.default_rng(8)
wood = walnut(); brass = material('brass', '#b58a46', .3, 1)
paper = material('card', '#e9dcc3', .92, both_sides=True); labels = material('labels', '#e9dcc3', .9)
inside = material('inside', '#21140c', .9)
root = empty('skillsCatalog')

# --- cabinet: two sides, a top and a base that stand proud, and dark insides ----
side, low, high = .011, .016, .012
x = W / 2 - .006; z0, z1 = -D / 2 + .004, D / 2 - .012
parts = [box('top', (W, high, D), wood, root, (0, H - high / 2, 0), bevel=.0035, segments=2, uv=grain(rng)),
         box('base', (W, low, D), wood, root, (0, low / 2, 0), bevel=.003, uv=grain(rng))]
for s in (-1, 1): parts.append(box('side', (side, H - low - high + .002, z1 - z0), wood, root, (s * (x - side / 2), (H + low - high) / 2, (z0 + z1) / 2), bevel=.001, uv=grain(rng, 2)))
parts.append(box('back', (2 * x - .01, H - low - high + .002, .006), wood, root, (0, (H + low - high) / 2, z0 + .003), uv=grain(rng)))
inner = x - side; rail = .0045; clear = H - low - high; each = (clear - 2 * rail) / 3
centre = [low + each * (i + .5) + rail * i for i in range(3)][::-1]  # top drawer first
for i in (0, 1): parts.append(box('rail', (2 * inner, rail, .012), wood, root, (0, centre[i] - each / 2 - rail / 2, z1 - .006), bevel=.0006, uv=grain(rng)))
# Behind the drawer fronts there is only shade.
for i in (1, 2): parts.append(box('void', (2 * inner, each, .002), inside, root, (0, centre[i], z1 - .012)))
v = [(-inner, low + .002, z0 + .007), (inner, low + .002, z0 + .007), (inner, H - high, z0 + .007), (-inner, H - high, z0 + .007)]
parts.append(mesh('hollow', v, [(0, 1, 2, 3)], inside, root, outward=False))


def front(row, parent, y, z):
    """A drawer front with its label and two knobs."""
    w, h = 2 * inner - .0024, each - .0024
    out = [box('front', (w, h, .013), wood, parent, (0, y, z), bevel=.0022, segments=2, uv=grain(rng))]
    f = z + .0065; lw, lh, e = .142, .0265, .0036
    ring = [(-lw / 2, -lh / 2), (lw / 2, -lh / 2), (lw / 2, lh / 2), (-lw / 2, lh / 2)]
    rings = [(ring, f - .001, 0), (ring, f + .0024, .0007), (ring, f + .0024, e - .0006), (ring, f + .0008, e)]
    V = [(px - math.copysign(k, px), y + py - math.copysign(k, py), zz) for r, zz, k in rings for px, py in r]
    F = [(a * 4 + i, a * 4 + (i + 1) % 4, a * 4 + 4 + (i + 1) % 4, a * 4 + 4 + i) for a in range(3) for i in range(4)]
    out.append(mesh('frame', V, F, brass, parent, outward=False, smooth=20))
    px, py = lw / 2 - e, lh / 2 - e
    out.append(mesh('label', [(-px, y - py, f + .001), (px, y - py, f + .001), (px, y + py, f + .001), (-px, y + py, f + .001)], [(0, 1, 2, 3)], labels, parent, outward=False,
                    uv=[(0, 1 - (row + 1) / 3), (1, 1 - (row + 1) / 3), (1, 1 - row / 3), (0, 1 - row / 3)]))
    for s in (-1, 1):
        out.append(lathe('knob', [(.0072, 0), (.0068, .0012), (.0032, .0022), (.003, .0062), (.0066, .0092), (.007, .0122), (.0045, .0148), (0, .0154)], brass, parent, (s * .105, y, f), segments=12, along='z'))
    return out


for i in (1, 2): parts += front(i, root, centre[i], z1 - .0065)
join('skillsCatalog:housing', *parts)

# --- the top drawer, and the cards in it ----------------------------------------
drawer = empty('drawer-at', root, (0, centre[0], z1))
deep = z1 - z0 - .022; wall = .006; half = each / 2
bits = front(0, drawer, 0, -.0065)
for s in (-1, 1): bits.append(box('wall', (wall, each - .008, deep), wood, drawer, (s * (inner - .002 - wall / 2), -.002, -.013 - deep / 2), uv=grain(rng, 2)))
bits.append(box('floor', (2 * inner - .006, .004, deep), wood, drawer, (0, -half + .003, -.013 - deep / 2), uv=grain(rng, 2)))
bits.append(box('end', (2 * inner - .006, each - .012, .005), wood, drawer, (0, -.003, -.013 - deep), uv=grain(rng)))
# A pile of cards, each a little out of line with the next.
cw, cd = CARD; pile = -half + .005; n = 7
for i in range(n):
    t = (each - .018) / n; dx, dz = rng.uniform(-.0012, .0012, 2)
    bits.append(box('pile', (cw - .004, t * .86, cd - .012), paper, drawer, (dx, pile + t * (i + .5), -.016 - cd / 2 + dz)))
moving = join('skillsCatalog:drawer', *bits)
for o in (moving,): o.parent = root; o.location = P(0, centre[0], z1)
bpy.data.objects.remove(drawer)

# The card lies face up with its foot at the drawer front, and turns on that edge.
y = pile + (each - .018) + .0012; r = .004; k = 4
ring = [(sx * (cw / 2 - r) + r * math.cos(a), cz + r * math.sin(a)) for sx, cz, a0 in ((1, -r, 0), (-1, -r, 90), (-1, -cd + r, 180), (1, -cd + r, 270)) for a in [math.radians(a0 + 90 * i / k) for i in range(k + 1)]]
m = len(ring); V = [(a, yy, b) for yy in (-.0004, .0004) for a, b in ring]
card = mesh('skillsCatalog:card', V, [tuple(range(m)), tuple(range(m, 2 * m))] + [(i, (i + 1) % m, m + (i + 1) % m, m + i) for i in range(m)], paper, moving, (0, y, -.0155), uv=lambda c, n: (c.x / cw + .5, -c.z / cd))

UP = math.pi / 2; RISE = .0135
settle = lambda t: smoothstep(t) + .018 * math.sin(math.pi * min(1, max(0, t))) ** 2 * min(1, max(0, t))
clips({moving: lambda t: ((0, 0, SLIDE * smoothstep(t / .62)), 0),
       card: lambda t: ((0, RISE * smoothstep((t - .3) / .4), .002 * smoothstep((t - .3) / .7)), UP * settle((t - .36) / .64))}, .8, .6)
print('CARD centre when open', [0, round(centre[0] + y + RISE + cd / 2, 5), round(z1 - .0155 + SLIDE + .002 + .0005, 5)], 'size', CARD)
finish(os.path.join(OUT, 'skillsCatalog.glb'))
