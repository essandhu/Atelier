"""Build pictureFrame.glb: a dark frame with a cream mount around a square picture.

Usage (Blender as a Python module, `pip install bpy`), from the repo root:
  python scripts/blender/build_picture_frame.py public/scene/props
  MODEL_DIR=public/scene/props node scripts/asset-pipeline/compress-geometry.mjs

The site hangs two, and puts a profile picture on `avatarSurface`. The origin is the middle of the
frame's back, so it hangs on the wall at the origin.
"""
import math, os, sys
from kit import *

OUT = sys.argv[-1]
SIZE, EDGE, PICTURE = .36, .018, .26
start()
black = material('frame', '#1c1512', .55); mount = material('mount', '#eee5d3', .95); bevel = material('bevel', '#fbf6ea', .9); brass = material('brass', '#b58a46', .3, 1)
root = empty('pictureFrame')


def square(steps, mat, name):
    """Nested squares given as (half width, height): a frame with mitred corners."""
    V = [(sx * r, sy * r, z) for r, z in steps for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    F = [(a * 4 + i, a * 4 + (i + 1) % 4, a * 4 + 4 + (i + 1) % 4, a * 4 + 4 + i) for a in range(len(steps) - 1) for i in range(4)]
    return mesh(name, V, F, mat, root, outward=False, smooth=20, uv=lambda c, n: (c.x, c.y))


h = SIZE / 2; p = PICTURE / 2; i = h - EDGE
join('pictureFrame:frame', square([(h, 0), (h, .024), (h - .0015, .0255), (i + .005, .0255), (i + .003, .0215)], black, 'f'), square([(i + .003, .0215), (i + .0005, .0215), (i, .0195), (i, .013)], brass, 'slip'),
     square([(i, .013), (p + .002, .013)], mount, 'm'), square([(p + .002, .013), (p, .0115)], bevel, 'b'))
mesh('avatarSurface', [(-p, -p, .0115), (p, -p, .0115), (p, p, .0115), (-p, p, .0115)], [(0, 1, 2, 3)], material('avatar', '#8c7a66', .6), root, outward=False, uv=[(0, 0), (1, 0), (1, 1), (0, 1)])
finish(os.path.join(OUT, 'pictureFrame.glb'))
