"""Build plant.glb: a white oleander in a terracotta pot.

Usage (Blender as a Python module, `pip install bpy`), from the repo root:
  python scripts/blender/build_plant.py public/scene/props
  MODEL_DIR=public/scene/props node scripts/asset-pipeline/compress-geometry.mjs

Leaves grow in threes along upright stems, as they do on Nerium oleander, and
each stem ends in a few five-petalled flowers. Every leaf is a folded, arching
strip of eight triangles, which keeps the whole plant under 4,500.
The origin is under the middle of the saucer.
"""
import math, os, sys
from kit import *
from book_parts import image, noise, srgb

OUT = sys.argv[-1]
start(); rng = np.random.default_rng(21)
POT_H, SOIL = .165, .147

# --- one small picture: leaf on the left, petal in the middle, bark on the right --
N = 256; yy, xx = np.mgrid[0:N, 0:N] / N
atlas = np.zeros((N, N, 3)); q = np.abs(xx * 2.5 - .5) * 2  # leaf: u 0 to .4
leaf = np.array([.052, .115, .038]) * (1 + .1 * noise(rng, N, 5, 20))[..., None] * (1.12 - .35 * q[..., None])
ribs = np.clip(np.sin((yy * 60 - q * 5) * math.tau / 2) - .75, 0, 1)[..., None]; leaf = leaf * (1 + .9 * ribs) + np.exp(-(q / .07) ** 2)[..., None] * np.array([.17, .20, .08])
petal = np.array([.86, .82, .73]) * (1 - .05 * np.sin(xx * 120))[..., None]; throat = np.clip(1 - yy / .34, 0, 1)[..., None]; petal = petal * (1 - throat) + np.array([.62, .58, .22]) * throat
bark = np.array([.13, .095, .05]) * (1 + .22 * noise(rng, N, 2, 12))[..., None]; young = np.clip((yy - .45) / .3, 0, 1)[..., None]; bark = bark * (1 - young) + np.array([.085, .125, .045]) * young
atlas = np.where(xx[..., None] < .4, leaf, np.where(xx[..., None] < .75, petal, bark))
green = material('foliage', '#ffffff', .5, both_sides=True, image=image('foliage', srgb(atlas)))
root = empty('plant'); V, F, UV = [], [], []
unit = lambda v: v / np.linalg.norm(v)


def add(points, faces, uv):
    b = len(V); V.extend(map(tuple, points)); F.extend(tuple(b + i for i in f) for f in faces); UV.extend(uv)


def blade(at, out, up, length, width, droop):
    """A leaf: two halves folded along the rib, bending over towards its tip."""
    side = unit(np.cross(out, up)); P0 = np.array(at); pts, uv = [], []; d = unit(out); n = unit(np.cross(side, d)); p = P0.copy(); last = 0
    for t, w in ((0, .1), (.32, .95), (.68, .8), (1, 0)):
        p = p + d * length * (t - last); last = t
        h = width / 2 * w; lift = n * h * .45
        if w: pts += [p - side * h + lift, p, p + side * h + lift]; uv += [(.2 - .19 * w, t), (.2, t), (.2 + .19 * w, t)]
        else: pts.append(p); uv.append((.2, t))
        d = unit(d - np.array([0, 1, 0]) * droop * .5); n = unit(np.cross(side, d))
    faces = [(0, 1, 4, 3), (1, 2, 5, 4), (3, 4, 7, 6), (4, 5, 8, 7), (6, 7, 9), (7, 8, 9)]
    add(pts, faces, uv)


def flower(at, facing, size):
    f = unit(facing); a = unit(np.cross(f, [.3, .2, 1])); b = np.cross(f, a); turn = rng.uniform(0, 1); centre = np.array(at)
    for i in range(5):
        t = (i + turn) * math.tau / 5; d = a * math.cos(t) + b * math.sin(t); s = np.cross(f, d)
        mid = centre + d * size * .56 + f * size * .2; tip = centre + d * size + f * size * .1
        pts = [centre, mid - s * size * .31, mid + s * size * .40 + f * size * .07, tip - s * size * .20, tip + s * size * .30 + f * size * .02]
        add(pts, [(0, 1, 2), (1, 3, 4, 2)], [(.575, .02), (.48, .55), (.67, .55), (.5, .98), (.65, .98)])


def stem(path, r0, r1, sides=5):
    n = len(path); pts, uv, faces = [], [], []; u = np.array([1., 0, .2])
    for i, p in enumerate(path):
        d = unit(path[min(i + 1, n - 1)] - path[max(i - 1, 0)]); u = unit(u - d * (u @ d)); s = np.cross(d, u); r = r0 + (r1 - r0) * i / (n - 1)
        pts += [p + r * (u * math.cos(k * math.tau / sides) + s * math.sin(k * math.tau / sides)) for k in range(sides)]; uv += [(.79 + .2 * k / sides, i / (n - 1)) for k in range(sides)]
    for i in range(n - 1): faces += [(i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k) for k in range(sides)]
    add(pts, faces, uv)


STEMS = 9
for s in range(STEMS):
    a = s * 2.39996 + .5; spread = .018 + .075 * math.sqrt(s / STEMS); tall = rng.uniform(.34, .44) * (1 - .22 * s / STEMS)
    foot = np.array([math.cos(a) * .028, SOIL - .005, math.sin(a) * .028]); head = np.array([math.cos(a) * spread * 1.45, SOIL + tall, math.sin(a) * spread * 1.45])
    middle = (foot + head) / 2 + np.array([math.cos(a), 0, math.sin(a)]) * spread * .3
    path = curve([foot, middle, head], 4); stem(path, .0042, .0018)
    whorls = 7; at = lambda t: np.array([np.interp(t * (len(path) - 1), range(len(path)), [p[k] for p in path]) for k in range(3)])
    for w in range(whorls):
        t = .3 + .68 * w / (whorls - 1); p = at(t); near = w / (whorls - 1)
        for k in range(3):
            b = k * math.tau / 3 + w * math.pi / 3 + rng.uniform(-.25, .25) + s; rise = .35 + .75 * near + rng.uniform(-.12, .12)
            out = np.array([math.cos(b) * math.cos(rise), math.sin(rise), math.sin(b) * math.cos(rise)])
            blade(p, out, np.array([0, 1., 0]), rng.uniform(.085, .115) * (1 - .25 * near), rng.uniform(.0155, .0195), rng.uniform(.3, .75) * (1 - .4 * near))
    if s % 4 != 3:
        for k in range(int(rng.integers(4, 7))):
            b = k * 2.4 + s; lean = np.array([math.cos(b) * .8, rng.uniform(.5, 1.1), math.sin(b) * .8]); stalk = head + unit(lean) * rng.uniform(.016, .034)
            stem([head, stalk], .0011, .0009, 3); flower(stalk, lean, rng.uniform(.020, .0255))
plant = mesh('plant:leaves', V, F, green, root, outward=False, uv=UV, smooth=70)

# --- pot, saucer and soil --------------------------------------------------------
M = 256; grit = noise(rng, M, 1.2, 1.2); stain = noise(rng, M, 40, 26)
fired = np.array([.43, .175, .085]) * (1 + .05 * grit + .09 * stain)[..., None] + np.clip(stain - .7, 0, 1)[..., None] * np.array([.10, .10, .08])
clay = material('terracotta', '#ffffff', .93, image=image('terracotta', srgb(fired)))
soil = material('soil', '#ffffff', 1, image=image('soil', srgb(np.array([.035, .024, .015]) * np.clip(1 + .55 * noise(rng, 64, 1, 1) + .3 * noise(rng, 64, 4, 4), .2, 3)[..., None])))
wrap = lambda c, n: (abs(math.atan2(c.x, c.z)) / math.pi * 1.5, math.hypot(c.x, c.z) * 3 + c.y * 4)
pot = [(.086, .012), (.108, .125), (.120, .126), (.1235, .130), (.1265, .158), (.1235, .1645), (.1165, .1645), (.1135, .158), (.112, SOIL - .004)]
saucer = [(.10, 0), (.118, .003), (.124, .019), (.120, .021), (.112, .010), (.085, .009)]
join('plant:pot', *[lathe('pot', o, clay, root, segments=26, uv=wrap, smooth=40) for o in (pot, saucer)])
lathe('plant:soil', [(.113, SOIL - .004), (.07, SOIL + .002), (0, SOIL + .005)], soil, root, segments=18, smooth=80, uv=lambda c, n: (c.x * 7, c.z * 7))
finish(os.path.join(OUT, 'plant.glb'))
