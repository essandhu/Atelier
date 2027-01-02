"""Build the static room and desk, and bake their light.

Usage (Blender as a Python module, `pip install bpy`), from the repo root:
  python scripts/blender/room.py build
  python scripts/blender/room.py bake <evening|day|morning|night> [size] [samples]
  python scripts/blender/room.py preview <state> <out.png> [width] [samples]

`build` writes public/scene/room/room.glb; compress it afterwards with
  MODEL_DIR=public/scene/room node scripts/asset-pipeline/compress-geometry.mjs
`bake` writes public/scene/lightmaps/<state>.webp (soft light: sky plus every
bounce), <state>.hdr (surroundings seen from the desk, for reflections and for
lighting objects that move) and the brightness scale in light-scale.json.
Direct sun and lamp light are left out of the bakes: the site renders those
live, so objects that move take their shadows with them.

The bookcase's books come from `bookshelf.py`. It also paints their spines, so
run it first if the books change.

Positions come from src/scene/room/layout.json, which the site also reads.
three.js (x, y, z) is Blender (x, -z, y). Changing any geometry here means
running `build` and all four bakes again, because the lightmap layout changes.
"""
import ctypes, json, math, os, random, subprocess, sys, tempfile, time
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bookshelf

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
L = json.load(open(os.path.join(ROOT, 'src/scene/room/layout.json')))
mode = sys.argv[1]
state = sys.argv[2] if mode != 'build' else 'evening'
MODEL = os.path.join(ROOT, 'public/scene/room/room.glb')
LIGHTMAPS = os.path.join(ROOT, 'public/scene/lightmaps')
SCALES = os.path.join(ROOT, 'src/scene/room/light-scale.json')
random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
C = bpy.context.collection
P = lambda x, y, z: (x, -z, y)


def lin(h):
    h = h.lstrip('#')
    return [((int(h[i:i + 2], 16) / 255) ** 2.2) for i in (0, 2, 4)] + [1]


def mat(name, color, rough=.7, metal=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    return m


# Walnut carries scanned maps on the site. This is their average colour, which
# is all the bounced light needs.
walnut = mat('walnut', '#55351d', .5)
# The bookcase: the same scan, stained darker. It reflects less of the room.
shelving = mat('shelving', '#301d11', .55)
brass = mat('brass', '#a9803f', .26, 1)
trim = mat('trim', '#33201a', .6)
plaster = mat('plaster', '#cfc8bb', .95)
floor = mat('floor', '#443224', .55)
enamel = mat('enamel', '#e8d6b8', .5)
green = mat('shade', '#1c4232', .2)
linen = mat('linen', '#b9a88a', .95)
leather = mat('leather', '#1d2e26', .5)
gilt = mat('gilt', '#b98f45', .35, 1)
# The picture of the spines gives the books their colour. This is the average.
bindings = mat('bindings', '#5d4232', .7)
parts = []


def box(center, size, material, bevel=.004, parent=None, weight=1.0, segments=2):
    bpy.ops.mesh.primitive_cube_add(size=1, location=P(*center))
    o = bpy.context.object
    o.scale = (size[0], size[2], size[1])
    bpy.ops.object.transform_apply(location=False, rotation=False)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL')
        b.width = min(bevel, min(size) * .3)
        b.segments = segments
    o.data.materials.append(material)
    return finish(o, parent, weight)


def finish(o, parent, weight):
    if parent:
        o.parent = parent
        o.matrix_parent_inverse.identity()
    # Lightmap resolution given to this part, relative to its real size.
    a = o.data.attributes.new('lmWeight', 'FLOAT', 'FACE')
    a.data.foreach_set('value', [weight] * len(o.data.polygons))
    parts.append(o)
    return o


def cylinder(center, radius, height, material, weight=1.0, verts=32):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=height, location=P(*center))
    o = bpy.context.object
    b = o.modifiers.new('b', 'BEVEL')
    b.width = .003; b.segments = 2; b.limit_method = 'ANGLE'
    o.data.materials.append(material)
    return finish(o, None, weight)


def solid(name, verts, faces, material, weight=1.0, parent=None):
    """A part made from three.js coordinates, with its normals facing out."""
    me = bpy.data.meshes.new(name); me.from_pydata([P(*v) for v in verts], [], faces); me.update()
    o = bpy.data.objects.new(name, me); C.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=1e-6)
    bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    me.materials.append(material)
    return finish(o, parent, weight)


def lathe(centre, outline, material, weight=1.0, segments=40, inwards=False):
    """Turns an outline of (radius, height) points, listed from the bottom up."""
    cx, cy, cz = centre; V = []; n = len(outline)
    for i in range(segments):
        a = i * math.tau / segments
        V += [(cx + r * math.cos(a), cy + y, cz + r * math.sin(a)) for r, y in outline]
    F = [(i * n + j, i * n + j + 1, (i + 1) % segments * n + j + 1, (i + 1) % segments * n + j) for i in range(segments) for j in range(n - 1)]
    o = solid('turned', V, F, material, weight)
    # An open shape has no inside to go by, so the outline decides.
    me = o.data; want = -1 if inwards else 1
    out = sum(((p.center.x - cx) * p.normal.x + (p.center.y + cz) * p.normal.y) * p.area for p in me.polygons)
    if out * want < 0: me.flip_normals()
    return o


def smooth(points, steps=8):
    """A curve through the points (Catmull-Rom)."""
    p = [np.array(q, float) for q in points]; p = [2 * p[0] - p[1]] + p + [2 * p[-1] - p[-2]]; out = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for i in range(steps):
            t = i / steps; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [p[-2]]


def tube(path, radius, material, weight=1.0, sides=10):
    V, F = [], []; up = np.array([1., 0, 0])
    for i, q in enumerate(path):
        d = path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]; d = d / np.linalg.norm(d)
        u = up - d * (up @ d); u /= np.linalg.norm(u); v = np.cross(d, u); up = u
        V += [tuple(q + radius * (u * math.cos(a) + v * math.sin(a))) for a in [k * math.tau / sides for k in range(sides)]]
    for i in range(len(path) - 1):
        for k in range(sides): F.append((i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k))
    F += [tuple(range(sides)), tuple(range((len(path) - 1) * sides, len(path) * sides))]
    return solid('tube', V, F, material, weight)


# --- desk ---------------------------------------------------------------------
D = L['desk']; top = L['deskTopY']; WD = D['width']; zb, zf = D['backZ'], D['frontZ']


def board(profile, x0, x1, material, weight=1.0, along='x'):
    """A plank: an outline seen from its end, stretched along the grain.

    The outline lists (z, y) points anticlockwise seen from +X, or (x, y)
    points when the plank runs along z."""
    n = len(profile); V = []
    for a in (x0, x1):
        V += [P(a, y, c) if along == 'x' else P(c, y, a) for c, y in profile]
    F = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    F += [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
    me = bpy.data.meshes.new('board'); me.from_pydata(V, [], F); me.update()
    o = bpy.data.objects.new('board', me); C.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    me.materials.append(material)
    return finish(o, None, weight)


# The top is glued from planks, with a cross board at each end to keep it flat.
# Every plank has slightly broken edges, so the joints catch the light.
THICK = .032; CAP = .115; EASE = .0012
def plank_outline(a, b): return [(a, top - THICK), (b, top - THICK), (b, top - EASE), (b - EASE, top), (a + EASE, top), (a, top - EASE)]
def nosing(a, edge):
    """Plank outline whose outer edge is rounded over and undercut."""
    s = 1 if edge > a else -1; r = .009
    arc = [(edge - s * r * (1 - math.cos(t)), top - r * (1 - math.sin(t))) for t in [math.radians(d) for d in range(0, 91, 15)]]
    return [(a, top - THICK), (edge - s * .014, top - THICK), (edge - s * .002, top - .019)] + arc + [(a + s * EASE, top), (a, top - EASE)]
inner = WD / 2 - CAP
cuts = [zb]
while cuts[-1] < zf - .22: cuts.append(cuts[-1] + random.uniform(.13, .175))
cuts[-1] = (cuts[-2] + zf) / 2; cuts.append(zf)
for a, b in zip(cuts, cuts[1:]):
    outline = nosing(a, b) if b == zf else nosing(b, a) if a == zb else plank_outline(a, b)
    board(outline, -inner, inner, walnut, 1.4)
for s in (-1, 1): board(nosing(s * inner, s * WD / 2), zb, zf, walnut, 1.4, along='z')
# A panel underneath closes the joints, so no light shows through them.
box((0, top - THICK - .007, (zb + zf) / 2), (WD - .05, .018, zf - zb - .05), walnut, .002, weight=.2)

# Frame: rails, tapered legs, and three drawers on the side facing the viewer.
RAIL = .115; yr = top - THICK - .014 - RAIL / 2; inset = .045; LEG = .062
fz, bz_ = zf - inset - LEG / 2, zb + inset + LEG / 2; lx = WD / 2 - inset - LEG / 2
box((0, yr, bz_), (2 * lx, RAIL, .024), walnut, .002, weight=.25)
for s in (-1, 1): box((s * lx, yr, (fz + bz_) / 2), (.024, RAIL, fz - bz_), walnut, .002, weight=.25)
box((0, yr, fz - .004), (2 * lx, RAIL, .024), walnut, .001, weight=.35)
clear = 2 * lx - LEG; drawer = (clear - 4 * .02) / 3
for i in (-1, 0, 1):
    x = i * (drawer + .02); front = fz + .008
    box((x, yr, front + .008), (drawer, RAIL - .026, .016), walnut, .0035, weight=.5, segments=3)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=.0125, location=P(x, yr, front + .034))
    knob = bpy.context.object; knob.scale = (1, .72, 1); bpy.ops.object.transform_apply(scale=True, location=False, rotation=False)
    knob.data.materials.append(brass); finish(knob, None, .6)
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=.0055, depth=.02, location=P(x, yr, front + .022), rotation=(math.pi / 2, 0, 0))
    stem = bpy.context.object; stem.data.materials.append(brass); finish(stem, None, .5)
for sx in (-1, 1):
    for z in (fz, bz_):
        h = top - THICK - .014; x = sx * lx; low = yr - RAIL / 2 - .01
        V = []
        for y, k in ((h, 1), (low, 1), (0, .6)):
            r = LEG / 2 * k; V += [P(x + a * r, y, z + b * r) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        F = [(0, 1, 2, 3), (11, 10, 9, 8)] + [(4 * j + i, 4 * j + 4 + i, 4 * j + 4 + (i + 1) % 4, 4 * j + (i + 1) % 4) for j in (0, 1) for i in range(4)]
        me = bpy.data.meshes.new('leg'); me.from_pydata(V, [], F); me.update()
        o = bpy.data.objects.new('leg', me); C.objects.link(o)
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
        m = o.modifiers.new('b', 'BEVEL'); m.width = .0035; m.segments = 2; m.limit_method = 'ANGLE'
        me.materials.append(walnut); finish(o, None, .3)

# --- desk mat and book rest ------------------------------------------------------
M = L['deskMat']; (mx, mz), (mw, md), mt = M['centre'], M['size'], M['thickness']
def rounded(hw, hd, r, n=8):
    out = []
    for sx, sz, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n); out.append((mx + sx * (hw - r) + r * math.cos(a), mz + sz * (hd - r) + r * math.sin(a)))
    return out
def layer(ring, y0, y1, ease, material, weight):
    n = len(ring); V = [(x, y0, z) for x, z in ring] + [(x, y1 - ease, z) for x, z in ring]
    V += [(x + (mx - x) * ease / mw * 2, y1, z + (mz - z) * ease / md * 2) for x, z in ring]
    return solid('mat', V, [tuple(range(n)), tuple(range(2 * n, 3 * n))] + [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in (0, 1) for i in range(n)], material, weight)
layer(rounded(mw / 2, md / 2, .02), top, top + mt, .0008, leather, 1.4)
# A gilt line, tooled into the border.
for inset, width in ((.017, .0028), (.0235, .0012)):
    a, b = rounded(mw / 2 - inset, md / 2 - inset, .012), rounded(mw / 2 - inset - width, md / 2 - inset - width, .011); n = len(a)
    line = solid('line', [(x, top + mt + .0004, z) for x, z in a + b], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], gilt, .5)
    if line.data.polygons[0].normal.z < 0: line.data.flip_normals()

R = L['bookRest']; tilt, yaw = math.radians(R['tiltDeg']), math.radians(R['yawDeg'])
def rest(x, y, z):
    """From the book's own axes to the room's."""
    y, z = y * math.cos(tilt) - z * math.sin(tilt), y * math.sin(tilt) + z * math.cos(tilt)
    return (R['position'][0] + x * math.cos(yaw) + z * math.sin(yaw), R['position'][1] + y, R['position'][2] - x * math.sin(yaw) + z * math.cos(yaw))
(z0, z1), hw = R['depth'], R['width'] / 2
V = [rest(x, R['top'], z) for x in (-hw, hw) for z in (z0, z1)]
V += [(x, top + mt, z) for x, _, z in V]
o = solid('rest', V, [(0, 1, 3, 2), (4, 5, 7, 6), (0, 1, 5, 4), (2, 3, 7, 6), (0, 2, 6, 4), (1, 3, 7, 5)], walnut, .8)
m = o.modifiers.new('b', 'BEVEL'); m.width = .002; m.segments = 2; m.limit_method = 'ANGLE'

# --- lamp -----------------------------------------------------------------------
B, bulb = L['lamp']['base'], L['lamp']['bulb']; POST = .585
lathe(B, [(.0, .0), (.098, .0), (.1, .003), (.1, .009), (.097, .0125), (.091, .014), (.0895, .018), (.086, .0205), (.062, .0265), (.036, .0325),
          (.021, .040), (.0155, .050), (.0135, .060), (.0135, .0635), (.0075, .066), (.0075, .285), (.0125, .288), (.0135, .292), (.0135, .312), (.0125, .316),
          (.0075, .319), (.0075, POST - .03), (.011, POST - .027), (.012, POST - .022), (.012, POST - .004), (.0085, POST), (.0, POST)], brass, .8)
arm = [(B[0], B[1] + y, B[2] + z * (bulb[2] - B[2])) for y, z in ((POST - .002, 0), (POST + .032, .03), (POST + .062, .2), (POST + .070, .5), (POST + .058, .8), (POST + .034, .97), (POST + .008, 1))]
tube(smooth(arm), .0056, brass, .8)
shade = (bulb[0], bulb[1] + .03, bulb[2])
lathe(shade, [(.1172, -.0655), (.1195, -.0695), (.1226, -.0685), (.1226, -.0635), (.1192, -.0605), (.1185, -.0605)], brass, .8, 56)
lathe(shade, [(.1188, -.0612), (.112, -.049), (.0885, -.010), (.070, .024), (.056, .050), (.0525, .0575), (.046, .0615), (.0385, .0628)], green, 1.2, 56)
lathe(shade, [(.0385, .0625), (.0385, .0648), (.0365, .0662), (.0285, .067), (.0258, .0695), (.0245, .078), (.019, .0815), (.0, .082)], brass, .8, 40)
lathe(shade, [(.1172, -.0655), (.1095, -.049), (.086, -.010), (.0675, .024), (.0535, .050), (.049, .055), (.0, .057)], enamel, 1.0, 56, inwards=True)
lathe(shade, [(.0, -.008), (.012, -.008), (.0145, -.005), (.0145, .055)], brass, .4, 20)
# Pull chain: small beads with a turned end.
cx, cz = bulb[0] - .052, bulb[2] + .052
tube([np.array([cx, bulb[1] + y, cz]) for y in (.03, -.02, -.07, -.105)], .0011, brass, .3, 6)
lathe((cx, bulb[1] - .122, cz), [(.0, .0), (.0035, .001), (.0048, .005), (.004, .010), (.0018, .015), (.0018, .018), (.0, .018)], brass, .5, 14)
cable = [(B[0] + x, top + y, B[2] + z) for x, y, z in ((0, .008, -.09), (.02, .0036, -.13), (.075, .0032, -.19), (.085, .0032, -.27), (.06, .0032, zb - B[2] + .012), (.058, -.004, zb - B[2] - .006), (.056, -.3, zb - B[2] - .008))]
tube(smooth(cable), .0029, trim, .3, 8)

# --- shell --------------------------------------------------------------------
wz = L['backWallZ']; H = L['wallHeight']
# Separate boxes that only touch leave hairline gaps when drawn, and the sky
# shows through them, so neighbours overlap by E or a little more.
E = .002
box((0, -.01, 0), (10, .02, 10), floor, 0, weight=.10)
box((1.84, H / 2, wz - .05), (4.72, H, .1), plaster, 0, weight=.7)
# Starts just behind the window wall, so that only one clean corner shows.
box((-.524, H / 2, (wz - 1.05) / 2), (.08, H, -1.01 - wz), plaster, 0, weight=.6)

# --- window wall, in the window's own frame -----------------------------------
W = L['window']; pw, ph = W['paneWidth'], W['paneHeight']
bay = bpy.data.objects.new('bay', None); C.objects.link(bay)
bay.location = P(*W['position']); bay.rotation_euler = (0, 0, math.radians(W['yawDeg']))
base = -W['position'][1]; roof = H + base
hw, hh, f = pw / 2, ph / 2, .04
ox, oy = hw + f, hh + f
def wb(c, s, m, bevel=.003, weight=1.0): return box(c, s, m, bevel, bay, weight)
# The wall above is one piece from corner to corner. Its lower edge, where it
# meets the sides, is behind the curtains.
wb((-ox - 1.25 + E / 2, (oy + base) / 2, -.1), (2.5 + E, oy - base + E, .2), plaster, 0, .6)
wb((ox + .105 - E / 2, (oy + base) / 2, -.1), (.21 + E, oy - base + E, .2), plaster, 0)
wb((-1.145, (roof + oy) / 2, -.1), (2 * ox + 2.71, roof - oy, .2), plaster, 0, .6)
wb((0, (base - oy) / 2, -.1), (2 * ox, -oy - base, .2), plaster, 0, .6)
for s in (-1, 1):
    wb((s * (hw + f / 2), 0, -.1), (f, ph + 2 * f, .07), trim)
    wb((0, s * (hh + f / 2), -.1), (pw, f, .07), trim)
    # A stepped moulding inside the frame, and a flat casing around it.
    wb((s * (hw - .005), 0, -.088), (.016, ph, .022), trim, .004, .7)
    wb((0, s * (hh - .005), -.088), (pw - .02, .016, .022), trim, .004, .7)
    wb((s * (ox + .038), .0, .009), (.085, ph + 2 * f + .17, .022), trim, .005, .8)
    wb((s * (ox + .074), .0, .016), (.018, ph + 2 * f + .17, .034), trim, .006, .8)
wb((0, oy + .038, .009), (2 * ox + .17, .085, .022), trim, .005, .5)
# Glazing bars: a narrow nose in front of a wider strip that holds the glass.
for i in range(1, W['columns']):
    x = -hw + pw * i / W['columns']
    wb((x, 0, -.092), (.013, ph, .030), trim, .004); wb((x, 0, -.106), (.024, ph, .012), trim, .002, .6)
for i in range(1, W['rows']):
    y = -hh + ph * i / W['rows']
    wb((0, y, -.092), (pw, .013, .029), trim, .004); wb((0, y, -.106), (pw, .024, .011), trim, .002, .6)
wb((0, -oy - .015, .045), (pw + .36, .032, .23), trim, .009)
wb((0, -oy - .062, .012), (pw + .28, .065, .024), trim, .006, .6)

# Linen curtains, drawn back to either side.
def curtain(x0, x1, folds, seed):
    r = random.Random(seed); nx, ny = folds * 12, 26; V, F = [], []; y0, y1 = base + .015, hh + .19
    lean = [r.uniform(-.35, .35) for _ in range(folds + 1)]; swell = [r.uniform(.75, 1.25) for _ in range(folds + 1)]
    for j in range(ny + 1):
        t = j / ny; y = y1 + (y0 - y1) * t; fall = min(1, t * 5)
        for i in range(nx + 1):
            u = i / nx * folds; k = min(int(u), folds - 1); g = u - k
            e = lambda q: q[k] * (1 - g) + q[k + 1] * g
            a = math.tau * u + e(lean) * math.sin(t * 2.6 + k) * fall
            V.append((x0 + (x1 - x0) * (u + .1 * math.sin(2 * a)) / folds, y, .105 + .032 * e(swell) * (.55 + .45 * fall) * math.sin(a)))
    for j in range(ny):
        for i in range(nx): q = j * (nx + 1) + i; F.append((q, q + nx + 1, q + nx + 2, q + 1))
    o = solid('curtain', V, F, linen, 1.3, bay)
    if sum(p.normal.y for p in o.data.polygons) > 0: o.data.flip_normals()
    uv = o.data.uv_layers.new(name='Sheet'); width = (x1 - x0) * 1.9
    own = o.data.attributes.new('lmOwn', 'FLOAT', 'FACE'); own.data.foreach_set('value', [1] * len(o.data.polygons))
    for l in o.data.loops: j, i = divmod(l.vertex_index, nx + 1); uv.data[l.index].uv = (i / nx * width, (1 - j / ny) * (y1 - y0))
    return o
# Wide enough to hide the corner beside the window.
curtain(hw + .035, hw + .382, 7, 3); curtain(-hw - .335, -hw - .035, 6, 8)
rod = [np.array([x, hh + .2, .105]) for x in (-hw - .42, 0, hw + .42)]
c, sn = math.cos(math.radians(W['yawDeg'])), math.sin(math.radians(W['yawDeg']))
place = lambda q: np.array([W['position'][0] + q[0] * c + q[2] * sn, W['position'][1] + q[1], W['position'][2] - q[0] * sn + q[2] * c])
tube([place(q) for q in rod], .009, brass, .3)

random.seed(4)
# --- bookcase -----------------------------------------------------------------
# A dark walnut case: cupboards below, three open shelves above. `bookshelf.py`
# decides which books stand where, and paints their spines.
(bx, by, bz), (sw, sh, sd) = L['bookshelf']['position'], L['bookshelf']['size']
x0, x1, zr, zs = bx - sw / 2, bx + sw / 2, bz - sd / 2, bz + sd / 2
SIDE, MID, BOARD, LOW = bookshelf.SIDE_WALL, bookshelf.MIDDLE, bookshelf.BOARD, bookshelf.SHELVES[0]
CORNICE, PLINTH = .05, .075


def stained(o, tone=.5):
    """Darker than the desk, from the same tree."""
    o['tone'] = tone
    return o


def moulding(levels, weight=.5):
    """A profile of (outset, height) run around the front and both sides."""
    V = []; n = len(levels)
    for out, y in levels: V += [(x0 - out, y, zr), (x0 - out, y, zs + out), (x1 + out, y, zs + out), (x1 + out, y, zr)]
    F = [(4 * j + k, 4 * j + (k + 1) % 4, 4 * j + 4 + (k + 1) % 4, 4 * j + 4 + k) for j in range(n - 1) for k in range(4)] + [(0, 1, 2, 3), tuple(range(4 * n - 4, 4 * n))]
    return stained(solid('moulding', V, F, shelving, weight))


moulding([(.006, 0), (.006, PLINTH - .014), (.004, PLINTH - .006), (-.002, PLINTH)], .3)
top_y = sh - CORNICE
moulding([(-.002, top_y), (.004, top_y + .004), (.004, top_y + .010)] + [(.005 + .015 * (1 - math.cos(t)), top_y + .012 + .020 * math.sin(t)) for t in [math.radians(a) for a in (0, 30, 60, 90)]] + [(.024, top_y + .034), (.024, sh - .002), (.022, sh)])
for x, wide, out in ((x0 + SIDE / 2, SIDE, 0), (x1 - SIDE / 2, SIDE, 0), (bx, MID, -.002)):
    stained(box((x, (PLINTH + top_y) / 2, bz + out / 2), (wide, top_y - PLINTH, sd + out), shelving, .0025, weight=.6, segments=1))
# The back is made of upright boards, so it catches a little light at the joints.
back = 12
for i in range(back):
    a, b = x0 + (x1 - x0) * i / back, x0 + (x1 - x0) * (i + 1) / back; y0, y1, e = LOW, top_y, .003
    o = solid('back', [(a + e, y0, zr + .012), (b - e, y0, zr + .012), (b - e, y1, zr + .012), (a + e, y1, zr + .012), (a, y0, zr + .008), (b, y0, zr + .008), (b, y1, zr + .008), (a, y1, zr + .008)], [(0, 1, 2, 3), (4, 0, 3, 7), (1, 5, 6, 2)], shelving, .45)
    if o.data.polygons[0].normal.y > 0: o.data.flip_normals()
    stained(o, .36)
bays = ((x0 + SIDE, bx - MID / 2), (bx + MID / 2, x1 - SIDE))
for y in (*bookshelf.SHELVES, top_y - BOARD / 2 + .004):
    lo, hi, f = y - BOARD / 2, y + BOARD / 2, zs - .003
    for a, b in bays:
        stained(board([(zr + .01, lo), (f - .004, lo), (f - .001, lo + .003), (f, y), (f - .001, hi - .003), (f - .004, hi), (zr + .01, hi)], a, b, shelving, .8))
# Cupboard doors: a frame with a raised panel, and a small brass knob.
for a, b in bays:
    mid = (a + b) / 2; y0, y1 = PLINTH + .003, LOW - BOARD / 2 - .003; rail = .048; f = zs - .006
    for s, (p, q) in enumerate(((a + .003, mid - .0015), (mid + .0015, b - .003))):
        for x in (p + rail / 2, q - rail / 2): stained(box((x, (y0 + y1) / 2, f - .009), (rail, y1 - y0, .018), shelving, 0, weight=.3))
        for y in (y0 + rail / 2, y1 - rail / 2): stained(box(((p + q) / 2, y, f - .009), (q - p - 2 * rail, rail, .018), shelving, 0, weight=.3))
        V = []
        for inset, deep in ((0, .010), (.012, .010), (.034, .002)):
            e = rail + inset; V += [(p + e, y0 + e, f - deep), (q - e, y0 + e, f - deep), (q - e, y1 - e, f - deep), (p + e, y1 - e, f - deep)]
        o = solid('panel', V, [(4 * j + k, 4 * j + (k + 1) % 4, 4 * j + 4 + (k + 1) % 4, 4 * j + 4 + k) for j in (0, 1) for k in range(4)] + [(8, 9, 10, 11)], shelving, .3)
        if o.data.polygons[-1].normal.y > 0: o.data.flip_normals()
        stained(o)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=.011, location=P(q - rail / 2 if s == 0 else p + rail / 2, y1 - .10, f + .012))
        o = bpy.context.object; o.data.materials.append(brass); finish(o, None, .4)

V, F, U, K = bookshelf.books_mesh((sw, sh, sd))
me = bpy.data.meshes.new('books'); me.from_pydata([P(x0 + x, y, zs - .02 + z) for x, y, z in V], [], F); me.update()
me.uv_layers.new(name='Sheet').data.foreach_set('uv', np.ravel(U))
me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER').data.foreach_set('color', np.ravel(K))
me.materials.append(bindings)
o = bpy.data.objects.new('books', me); C.objects.link(o); finish(o, None, .9)

for name, x, y in bookshelf.plan((sw, sh, sd))[1]:
    at = (x0 + x, y, zs - .13)
    if name == 'vase':
        lathe(at, [(0, 0), (.026, 0)] + smooth([(.028, .003), (.042, .028), (.047, .052), (.04, .076), (.02, .099), (.0145, .118), (.021, .134)], 2) + [(.019, .134), (.012, .12)], green, .5, 30)
    elif name == 'ball':
        stained(lathe(at, [(0, 0), (.04, 0), (.04, .008), (.032, .014), (.014, .02), (.011, .034), (.02, .042), (.02, .046), (0, .046)], shelving, .5, 20), .6)
        lathe((at[0], y + .044, at[2]), [(.042 * math.sin(t), .042 * (1 - math.cos(t))) for t in [math.pi * k / 12 for k in range(13)]], brass, .5, 24)
    elif name == 'jar':
        lathe(at, [(0, 0), (.036, 0)] + smooth([(.038, .004), (.05, .045), (.06, .09), (.054, .122), (.034, .14)], 3) + [(.034, .152), (.041, .153), (.042, .168)] + smooth([(.039, .176), (.022, .183), (.008, .186)], 2) + [(.011, .192), (.007, .2), (0, .201)], plaster, .6, 30)

# --- plant stand --------------------------------------------------------------
(px, _, pz), sth, sr = L['plantStand']['position'], L['plantStand']['height'], L['plantStand']['radius']
cylinder((px, sth - .01, pz), sr, .02, walnut)
for i in range(3):
    t = i * math.tau / 3 + .5
    cylinder((px + .7 * sr * math.cos(t), (sth - .02) / 2, pz + .7 * sr * math.sin(t)), .01, sth - .02, walnut, verts=12)


def material_coordinates(o):
    """UV 1 and a tone for one part, set before the parts become one mesh.

    U follows the part's longest side, which is how its grain runs. Wood also
    starts at a random place in the scan and gets its own tone, so no two
    planks look alike. Units are metres, except that wood is stretched to
    repeat every 2 m along the grain: planks are at most that long."""
    me = o.data; wood = me.materials[0] in (walnut, shelving)
    for uv in list(me.uv_layers):
        if uv.name != 'Sheet': me.uv_layers.remove(uv)
    uv = me.uv_layers.new(name='UVMap')
    co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    grain = int(np.argmax(np.ptp(co, axis=0)))
    du, dv = (random.random(), random.random()) if wood else (0, 0)
    sheet = me.uv_layers.get('Sheet')
    # Leather and linen scans cover 0.2 m.
    fine = 5 if me.materials[0] in (leather, linen) else 1
    for p in me.polygons:
        if sheet:
            for li in p.loop_indices: uv.data[li].uv = sheet.data[li].uv * fine
            continue
        n = [abs(v) for v in p.normal]; k = n.index(max(n))
        rest = [i for i in (0, 1, 2) if i != k]
        a = grain if grain in rest else rest[0]; b = [i for i in rest if i != a][0]
        for li in p.loop_indices:
            v = co[me.loops[li].vertex_index]
            uv.data[li].uv = (v[a] * (.5 if wood else fine) + du, v[b] * fine + dv + (v[k] if wood else 0))
    if 'Color' in me.color_attributes:
        me.color_attributes.active_color = me.color_attributes['Color']; return
    tone = random.uniform(.74, 1) * o.get('tone', 1) if wood else 1
    colour = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
    shades = np.tile([tone, tone ** 1.08, tone ** 1.15, 1], (len(me.loops), 1))
    if o.name.startswith('board'):  # dirt and old polish gather in the joints
        for p in me.polygons:
            if .2 < p.normal.z < .9 and p.area < 1.9 * EASE * max(np.ptp(co, axis=0)): shades[list(p.loop_indices), :3] *= .3
    colour.data.foreach_set('color', shades.ravel())
    me.color_attributes.active_color = colour


def merge():
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.convert(target='MESH')
    for o in parts: material_coordinates(o)
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = o.data.name = 'room'
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    me = o.data
    # UV 2: unique, for the lightmap.
    lm = me.uv_layers.new(name='Lightmap'); me.uv_layers.active = lm
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.0)
    bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode='OBJECT')
    # Cloth keeps its own flat layout; cutting it at every fold would show seams.
    lm = me.uv_layers['Lightmap']; own = np.empty(len(me.polygons)); me.attributes['lmOwn'].data.foreach_get('value', own)
    def uv_area(p): q = [lm.data[i].uv for i in p.loop_indices]; return abs(sum(a.x * b.y - b.x * a.y for a, b in zip(q, q[1:] + q[:1]))) / 2
    others = [p for p in me.polygons if not own[p.index]]
    density = math.sqrt(sum(map(uv_area, others)) / sum(p.area for p in others))
    for p in me.polygons:
        if own[p.index]:
            side = 0 if p.center.x > -.9 else 9  # one island for each curtain
            # The folds are deep, and need the room their cloth really takes up.
            for li in p.loop_indices: u, v = me.uv_layers['Sheet'].data[li].uv; lm.data[li].uv = (u * 1.6 * density + side, v * density + 9)
    w = np.empty(len(me.polygons)); me.attributes['lmWeight'].data.foreach_get('value', w)
    lm = me.uv_layers['Lightmap']
    for p in me.polygons:
        for li in p.loop_indices: lm.data[li].uv *= w[p.index]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(margin=.0015, margin_method='FRACTION', rotate=True, scale=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    for name in ('lmWeight', 'lmOwn'): me.attributes.remove(me.attributes[name])
    me.uv_layers.remove(me.uv_layers['Sheet'])
    bpy.ops.object.shade_auto_smooth(angle=math.radians(35))
    return o


t0 = time.time()
room = merge()
print('BUILD_S', round(time.time() - t0, 1), 'triangles', sum(len(p.vertices) - 2 for p in room.data.polygons), flush=True)

if mode == 'build':
    os.makedirs(os.path.dirname(MODEL), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT'); room.select_set(True)
    bpy.ops.export_scene.gltf(filepath=MODEL, export_format='GLB', use_selection=True,
                              export_apply=True, export_yup=True, export_animations=False,
                              export_vertex_color='ACTIVE')
    sys.exit()

# --- things on the wall --------------------------------------------------------
# Separate models in the scene, here only so that they shade the wall and floor.
# Their places repeat `src/scene/background/positions.ts` and `ambient/positions.ts`;
# a test keeps the two alike.
SHADING = {
    'pinboard': [(.21, .815, -2.378)],
    'pictureFrame': [(0, 1.385, -2.4), (.42, 1.385, -2.4)],
    'plant': [(L['plantStand']['position'][0], L['plantStand']['height'], L['plantStand']['position'][2])],
}
for name, places in SHADING.items():
    plain = os.path.join(tempfile.mkdtemp(), f'{name}.glb')
    subprocess.run(['node', 'scripts/asset-pipeline/decompress-geometry.mjs', f'public/scene/props/{name}.glb', plain], cwd=ROOT, check=True)
    for place in places:
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=plain)
        for o in set(bpy.data.objects) - before:
            if not o.parent: o.location = P(*place)

# --- light --------------------------------------------------------------------
K = L['light'][state]
world = bpy.data.worlds.new('w'); S.world = world; world.use_nodes = True
bg = world.node_tree.nodes['Background']
bg.inputs[0].default_value = lin(K['sky']); bg.inputs[1].default_value = K['skyEnergy']
live, soft = [], []
def light(name, kind, where, parent=None, **kw):
    d = bpy.data.lights.new(name, kind)
    for k, v in kw.items(): setattr(d, k, v)
    o = bpy.data.objects.new(name, d); C.objects.link(o)
    if parent: o.parent = parent
    o.location = where
    return o
sun = light('sun', 'SUN', (0, 0, 3), color=lin(K['sun'])[:3], energy=K['sunEnergy'], angle=math.radians(1.5))
dx, dz = L['light']['sunDirection']
d = Vector(P(dx, -math.tan(math.radians(K['sunElevationDeg'])), dz))
sun.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
lamp = light('lamp', 'SPOT', P(bulb[0], bulb[1] - .015, bulb[2]), color=lin(L['lamp']['color'])[:3], energy=K['lampWatts'],
             spot_size=math.radians(125), spot_blend=.6, shadow_soft_size=.03)
lamp.rotation_euler = (math.radians(-14), 0, 0)
live += [sun, lamp]
sky = light('sky', 'AREA', (0, .25, 0), bay, shape='RECTANGLE', size=pw, size_y=ph, color=lin(K['sky'])[:3], energy=18 * K['skyEnergy'])
sky.rotation_euler = (math.radians(90), 0, 0); sky.visible_camera = False
fill = light('fill', 'AREA', P(.3, 2.8, 1), size=3, color=lin(K['fill'])[:3], energy=K['fillWatts'])
fill.visible_camera = False

S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'
S.cycles.sample_clamp_indirect = 4

cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); C.objects.link(co); S.camera = co

if mode == 'preview':
    out, px, sm = sys.argv[3], int((sys.argv + [0] * 6)[4] or 960), int((sys.argv + [0] * 6)[5] or 48)
    cam.sensor_fit = 'VERTICAL'; cam.angle = math.radians(35)
    co.location = P(0, 1.5, 2.2)
    co.rotation_euler = (Vector(P(0, .9, 0)) - co.location).to_track_quat('-Z', 'Y').to_euler()
    S.cycles.samples = sm; S.cycles.use_denoising = True
    S.view_settings.view_transform = 'AgX'
    S.render.resolution_x = px; S.render.resolution_y = int(px * .625); S.render.filepath = os.path.abspath(out)
    bpy.ops.render.render(write_still=True)
    sys.exit()

size = int(sys.argv[3]) if len(sys.argv) > 3 else 2048
samples = int(sys.argv[4]) if len(sys.argv) > 4 else 128


def bake(light_path):
    im = bpy.data.images.new('lm', size, size, float_buffer=True)
    for m in room.data.materials:
        n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; m.node_tree.nodes.active = n
    for l in live: l.hide_render = light_path == 'DIRECT'
    bpy.ops.object.select_all(action='DESELECT'); room.select_set(True); bpy.context.view_layer.objects.active = room
    room.data.uv_layers.active = room.data.uv_layers['Lightmap']
    S.cycles.samples = samples; S.cycles.use_adaptive_sampling = False
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={light_path}, margin=6, margin_type='EXTEND')
    a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a)
    for l in live: l.hide_render = False
    return a.reshape(size, size, 4)


def denoise(a):
    """Blender does not denoise bakes, so call the library it ships with."""
    here = Path(bpy.__file__).resolve()
    found = [p for d in here.parents for p in (d / 'lib').glob('libOpenImageDenoise.so.2')]
    lib = ctypes.CDLL(str(found[0]))
    V, N, I, Z = ctypes.c_void_p, ctypes.c_char_p, ctypes.c_int, ctypes.c_size_t
    for name, result, args in (('oidnNewDevice', V, [I]), ('oidnCommitDevice', None, [V]), ('oidnNewFilter', V, [V, N]),
                               ('oidnSetSharedFilterImage', None, [V, N, V, I, Z, Z, Z, Z, Z]), ('oidnSetFilterBool', None, [V, N, ctypes.c_bool]), ('oidnCommitFilter', None, [V]),
                               ('oidnExecuteFilter', None, [V]), ('oidnGetDeviceError', I, [V, ctypes.POINTER(N)])):
        f = getattr(lib, name); f.restype = result; f.argtypes = args
    CPU, FLOAT3 = 1, 3
    src = np.ascontiguousarray(a[..., :3], np.float32); dst = np.empty_like(src)
    device = lib.oidnNewDevice(CPU); lib.oidnCommitDevice(device)
    f = lib.oidnNewFilter(device, b'RT')
    for name, image in ((b'color', src), (b'output', dst)):
        lib.oidnSetSharedFilterImage(f, name, image.ctypes.data, FLOAT3, size, size, 0, 0, 0)
    lib.oidnSetFilterBool(f, b'hdr', True)
    lib.oidnCommitFilter(f); lib.oidnExecuteFilter(f)
    message = ctypes.c_char_p()
    if lib.oidnGetDeviceError(device, ctypes.byref(message)): raise RuntimeError(message.value)
    return dst


t = time.time()
a = denoise(bake('INDIRECT') + bake('DIRECT'))
if os.environ.get('KEEP_RAW'): np.save(os.path.join(os.environ['KEEP_RAW'], state + '.npy'), a)
# 8 bits are enough once the values are scaled to their own maximum, stored
# with the sRGB curve and dithered by half a step to hide banding.
scale = float(np.percentile(a[..., :3].max(-1), 99.95))
v = np.clip(a[..., :3] / scale, 0, 1)
v = np.where(v <= .0031308, v * 12.92, 1.055 * np.power(v, 1 / 2.4) - .055)
v = np.clip(v + (np.random.default_rng(1).random(v.shape) - .5) / 255, 0, 1)
img = bpy.data.images.new('out', size, size, alpha=False)
img.colorspace_settings.name = 'sRGB'
img.pixels.foreach_set(np.dstack([v, np.ones((size, size))]).astype(np.float32).ravel())
os.makedirs(LIGHTMAPS, exist_ok=True)
img.filepath_raw = os.path.join(LIGHTMAPS, state + '.webp'); img.file_format = 'WEBP'
img.save(quality=98)
scales = json.load(open(SCALES)) if os.path.exists(SCALES) else {}
scales[state] = round(scale, 4)
json.dump(dict(sorted(scales.items())), open(SCALES, 'w'), indent=2); open(SCALES, 'a').write('\n')
print('BAKE', state, size, samples, 's', round(time.time() - t, 1), 'scale', scale, 'mean', float(a[..., :3].mean()), flush=True)

# The bake's two helper lights belong in this picture: it is what lights the
# objects that move.
sky.visible_camera = fill.visible_camera = True
# Surroundings seen from just above the desk. Looking along +X with +Y up puts
# the image in the orientation three.js expects.
cam.type = 'PANO'; cam.panorama_type = 'EQUIRECTANGULAR'
co.location = P(0, 1.0, .3); co.rotation_euler = (math.radians(90), 0, math.radians(-90))
S.render.resolution_x, S.render.resolution_y = 256, 128
S.cycles.samples = 256; S.cycles.use_denoising = True
S.view_settings.view_transform = 'Raw' if 'Raw' in [v.identifier for v in S.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Standard'
S.render.image_settings.file_format = 'HDR'
S.render.filepath = os.path.join(LIGHTMAPS, state + '.hdr')
bpy.ops.render.render(write_still=True)
print('ENV', state)
