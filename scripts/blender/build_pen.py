"""Build pen.glb: a black fountain pen with its cap on the back.

Usage (Blender as a Python module, `pip install bpy`), from the repo root:
  python scripts/blender/build_pen.py public/scene/props
  MODEL_DIR=public/scene/props node scripts/asset-pipeline/compress-geometry.mjs

It lies along X with the nib at +X. The origin is on the desk, under its middle.
"""
import math, os, sys
from kit import *

OUT = sys.argv[-1]
start()
resin = material('resin', '#15110f', .16); gold = material('gold', '#c79a4b', .25, 1)
root = empty('pen'); R = .0067; at = (0, R, 0); N = 18
# Points run from the cap's end towards the nib.
cap = [(0, -.072), (.0022, -.0718), (.0044, -.0705), (.0054, -.068), (.0062, -.055), (.0066, -.028), (.0066, -.0185)]
band = [(.00655, -.0185), (.0069, -.0183), (.0069, -.0132), (.0066, -.013), (.0058, -.013)]
barrel = [(.0058, -.013), (.006, .004), (.0058, .022), (.0054, .0325)]
ring = [(.0053, .0325), (.0056, .0328), (.0056, .0343), (.005, .0346)]
grip = [(.005, .0346), (.0045, .042), (.0042, .049), (.0045, .0505), (.0036, .0515), (0, .0515)]
turn = lambda name, line, mat: lathe(name, line, mat, root, at, segments=N, along='x', smooth=40)
parts = [turn('cap', cap, resin), turn('band', band, gold), turn('barrel', barrel, resin), turn('ring', ring, gold), turn('grip', grip, resin)]
# The nib is a curved leaf of gold over a slimmer black feed.
V, F = [], []; rows = [(.049, .0032), (.055, .0036), (.0605, .0031), (.066, .0016), (.0715, .0003)]; k = 6
for x, w in rows:
    for i in range(k + 1): a = (i / k - .5) * 2.1; V.append((x, .0031 * math.cos(a) * (1 - .45 * (x - .049) / .0225) - .0009, w * math.sin(a) / math.sin(1.05)))
for j in range(len(rows) - 1):
    for i in range(k): a = j * (k + 1) + i; F.append((a, a + 1, a + k + 2, a + k + 1))
nib = mesh('nib', V, F, material('nib', '#d3ab5c', .24, 1, both_sides=True), root, at, outward=False, smooth=60)
if nib.data.polygons[0].normal.z < 0: nib.data.flip_normals()
parts += [nib, lathe('feed', [(.0026, .049), (.0023, .06), (.0008, .068), (0, .0685)], resin, root, (0, R - .0006, 0), segments=8, along='x')]
# The clip springs from the end of the cap and ends in a small ball.
side = .0
path = curve([(-.0702, R + .0046, side), (-.066, R + .0078, side), (-.05, R + .0083, side), (-.033, R + .0079, side), (-.0295, R + .0076, side)], 3)
parts.append(sweep('clip', path, [(-.0011, -.0005), (.0011, -.0005), (.0011, .0005), (-.0011, .0005)], gold, root, up=(0, 1, 0)))
parts.append(lathe('ball', [(0, -.0015), (.0011, -.001), (.0015, 0), (.0011, .001), (0, .0015)], gold, root, (-.0295, R + .0074, side), segments=8))
join('pen:body', *parts)
finish(os.path.join(OUT, 'pen.glb'))
