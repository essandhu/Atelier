"""Build heroBook.glb: the open book at the centre of the desk.

Usage (Blender as a Python module, `pip install bpy`), from the repo root:
  python scripts/blender/build_hero_book.py public/scene/models
  node scripts/asset-pipeline/compress-geometry.mjs

A leather hardcover lying open. The pages rise out of the gutter and then run
flat, because the flat part of the right page is where the site puts text to
read. One loose leaf lies on the right; `open` turns it to the left, which
uncovers that page, and `close` turns it back.

The site dyes the leather and prints the pages, so these materials are found
by name: `binding`, `paperLeft`, `leafFront`, `leafBack`, `paperRight`. Each
printed side has coordinates that run 0 to 1 across the page as it is read.

Written in three.js axes: X across the spread, Y up, Z down the page, origin at
the spine. three.js (x, y, z) is Blender (x, -z, y).
"""
import bpy, bmesh, math, os, sys  # bpy first: it provides bmesh
import numpy as np
from mathutils import Quaternion, Vector
from book_parts import image, mat, page_edges

OUT = sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
rng = np.random.default_rng(11)
P = lambda x, y, z: (x, -z, y)

HALF_W, HALF_D = .22, .145      # the boards: 0.44 x 0.29 m open
BOARD_Y = (-.006, -.0025)
PAGE_D = HALF_D - .0045         # the boards stand proud of the pages
BOTTOM = BOARD_Y[1] + .0002
FLAT = .024                     # where a page stops curving
EDGE = .2085                    # outer edge of the top page
SLOPE = math.radians(1.1)       # the flat part falls slightly outwards
TILE = .2                       # metres per repeat of the leather


def profile(height, lift=0.0, curve=12, flat=3):
    """Right-hand page seen from the foot: points from the gutter outwards."""
    c, s = math.cos(SLOPE), math.sin(SLOPE)
    p3 = np.array([FLAT, height]); p2 = p3 + np.array([-c, s]) * .011
    p0 = np.array([.0009, .0006]); p1 = np.array([.0022, height * .8])
    pts = [(1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3
           for t in np.linspace(0, 1, curve + 1)]
    pts += [p3 + np.array([c, -s]) * (EDGE - FLAT) / c * i / flat for i in range(1, flat + 1)]
    pts = np.array(pts)
    if lift:
        d = np.gradient(pts, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True)
        pts = pts + np.column_stack([-d[:, 1], d[:, 0]]) * lift
    return pts


def lengths(pts): return np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])


RIGHT, LEFT = .0158, .0128      # the book is open nearer its front


# --- rig: the armature is the root node -----------------------------------------
LEAF_BONES = 9
arm = bpy.data.armatures.new('heroBook'); rig = bpy.data.objects.new('heroBook', arm)
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')


def bone(name, head, tail, parent=None):
    e = arm.edit_bones.new(name); e.head = P(*head); e.tail = P(*tail)
    if parent: e.parent = arm.edit_bones[parent]


bone('b_base', (0, BOARD_Y[0], 0), (0, BOARD_Y[0], .03))
leaf_path = profile(RIGHT, .0005, 16, 8); leaf_len = lengths(leaf_path)
# Short bones in the curve, long ones across the flat.
cuts = np.concatenate([np.linspace(0, .034, 5)[:-1], np.linspace(.034, leaf_len[-1], LEAF_BONES - 3)])
at = lambda path, s: np.array([np.interp(s, lengths(path), path[:, k]) for k in (0, 1)])
for i in range(LEAF_BONES):
    a, b = at(leaf_path, cuts[i]), at(leaf_path, cuts[i + 1])
    bone(f'b_leaf{i}', (*a, 0), (*b, 0), f'b_leaf{i - 1}' if i else 'b_base')
RIBBON = [(.0, .0005, -.138), (.0, .0032, -.11), (.0, .0026, .11), (.0005, .0016, .139), (.002, -.0035, .1475), (.0035, -.0048, .163)]
for i, (a, b) in enumerate(zip(RIBBON[2:], RIBBON[3:])): bone(f'b_ribbon{i}', a, b, f'b_ribbon{i - 1}' if i else 'b_base')
bpy.ops.object.mode_set(mode='OBJECT')


# --- mesh helpers ---------------------------------------------------------------
def mesh(name, verts, faces, fix=True):
    me = bpy.data.meshes.new(name); me.from_pydata([P(*v) for v in verts], [], faces); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if fix:
        b = bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free()
    return o


def finish(o, material, weights, bevel=0, smooth=40):
    o.data.materials.append(material)
    if bevel:
        m = o.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = 3; m.limit_method = 'ANGLE'
        bpy.context.view_layer.objects.active = o; o.select_set(True)
        bpy.ops.object.modifier_apply(modifier='b'); o.select_set(False)
    for p in o.data.polygons: p.use_smooth = True
    o.data.set_sharp_from_angle(angle=math.radians(smooth))
    for v in o.data.vertices:
        for name, w in weights(v.co):
            if w > 1e-4: (o.vertex_groups.get(name) or o.vertex_groups.new(name=name)).add([v.index], w, 'REPLACE')
    o.parent = rig; m = o.modifiers.new('a', 'ARMATURE'); m.object = rig
    return o


def set_uv(o, fn, name='UVMap'):
    uv = o.data.uv_layers.new(name=name)
    for p in o.data.polygons:
        for li in p.loop_indices:
            c = o.data.vertices[o.data.loops[li].vertex_index].co
            uv.data[li].uv = fn(Vector((c.x, c.z, -c.y)), Vector((p.normal.x, p.normal.z, -p.normal.y)))


base = lambda c: [('b_base', 1)]
edge_albedo, edge_normal = page_edges(rng)
M_binding = mat('binding', (.14, .06, .03), rough=.6)
M_edges = mat('pageEdge', image('pageEdge', edge_albedo), image('pageEdgeNormal', edge_normal, True))
PAPER = (.80, .73, .58)
M_left, M_front, M_back, M_right = [mat(n, PAPER, rough=.95) for n in ('paperLeft', 'leafFront', 'leafBack', 'paperRight')]
for m in (M_front, M_back): m.use_backface_culling = True
M_band = mat('headband', (.62, .47, .25), rough=.8)
M_ribbon = mat('ribbon', (.45, .18, .06), rough=.5)


# --- binding --------------------------------------------------------------------
def leather_uv(c, n):
    k = max(range(3), key=lambda i: abs(n[i]))
    return [(c.z / TILE, c.y / TILE), (c.x / TILE, c.z / TILE), (c.x / TILE, c.y / TILE)][k]


def board(name, side, corner=.004, steps=5):
    x0, x1 = .0155, HALF_W; ring = [(x0, HALF_D), (x0, -HALF_D)]
    for cz, a0 in ((-HALF_D + corner, -math.pi / 2), (HALF_D - corner, 0)):
        for i in range(steps + 1):
            a = a0 + i * math.pi / 2 / steps; ring.append((x1 - corner + corner * math.cos(a), cz + corner * math.sin(a)))
    n = len(ring)
    V = [(side * x, y, z) for y in BOARD_Y for x, z in ring]
    o = mesh(name, V, [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)])
    finish(o, M_binding, base, .0011); set_uv(o, leather_uv)
    # The gilding coordinates point at a plain part of the cover.
    set_uv(o, lambda c, n: (.5 + c.x * .02, .32 + c.z * .02), 'Stamp')


# The front cover is the left one in an open book.
board('heroBook:cover', -1); board('heroBook:back', 1)
V, F = [], []; n = 14
for z in (-HALF_D + .001, HALF_D - .001):
    for low in (0, 1):
        for i in range(n + 1):
            t = i / n * 2 - 1
            V.append((t * .0175, BOARD_Y[0] + .0004 + .0016 * (1 - t * t) + (0 if low else .0012), z))
m = n + 1
for i in range(n):
    F += [(i, i + 1, 2 * m + i + 1, 2 * m + i), (m + i, m + i + 1, 3 * m + i + 1, 3 * m + i), (i, i + 1, m + i + 1, m + i), (2 * m + i, 2 * m + i + 1, 3 * m + i + 1, 3 * m + i)]
spine = mesh('spine', V, F); finish(spine, M_binding, base, smooth=60); set_uv(spine, leather_uv)
set_uv(spine, lambda c, n: (.5 + c.x * .02, .32 + c.z * .02), 'Stamp')


# --- pages ----------------------------------------------------------------------
def block(side, height):
    """The sides of a stack of pages: cut edge, head and foot."""
    top = profile(height); rows = 5; V, F = [], []
    # Lower sheets lie flatter, so they reach further out.
    under = np.array([(x * (EDGE + .0052) / EDGE, BOTTOM) for x, _ in top]); k = len(top)
    def point(i, r, z):
        q = r / rows; x = under[i][0] * (1 - q) + top[i][0] * q; y = under[i][1] * (1 - q) + top[i][1] * q
        return (side * (x + (.0009 * math.sin(math.pi * q) if i == k - 1 else 0)), y, z)
    for z in (-PAGE_D, PAGE_D):
        for r in range(rows + 1):
            for i in range(k): V.append(point(i, r, z))
    layer = (rows + 1) * k; G = []
    for e in (0, 1):
        for r in range(rows):
            for i in range(k - 1): a = e * layer + r * k + i; G.append((a, a + 1, a + k + 1, a + k))
    for r in range(rows): a = r * k + k - 1; G.append((a, a + layer, a + layer + k, a + k))
    o = mesh('pagesRight' if side > 0 else 'pagesLeft', V, G, fix=False)
    b = bmesh.new(); b.from_mesh(o.data)
    for f in b.faces:
        c = f.calc_center_median(); want = Vector((0, -math.copysign(1, -c.y), 0)) if abs(f.normal.y) > .7 else Vector((side, 0, 0))
        want = Vector((0, math.copysign(1, c.y), 0)) if abs(f.normal.y) > .7 else want
        if f.normal.dot(want) < 0: f.normal_flip()
    b.to_mesh(o.data); b.free()
    uv = o.data.uv_layers.new(name='UVMap')
    for p in o.data.polygons:
        for li in p.loop_indices:
            vi = o.data.loops[li].vertex_index; c = o.data.vertices[vi].co; r = (vi % layer) // k
            uv.data[li].uv = ((c.x if abs(p.normal.y) > .7 else c.y + .31) * 5, r / rows)
    finish(o, M_edges, base, smooth=50)


def page(name, side, height, material, lift=.0001):
    """A printed side. `side` is where it lies; text always reads left to right."""
    pts = profile(height, lift, 14, 3); s = lengths(pts); V, F = [], []; Z = 2
    for j in range(Z + 1):
        z = -PAGE_D + 2 * PAGE_D * j / Z
        V += [(side * x, y, z) for x, y in pts]
    k = len(pts)
    for j in range(Z):
        for i in range(k - 1):
            a = j * k + i; q = (a, a + k, a + k + 1, a + 1); F.append(q if side > 0 else q[::-1])
    o = mesh(name, V, F, fix=False); uv = o.data.uv_layers.new(name='UVMap')
    for l in o.data.loops:
        u = s[l.vertex_index % k] / s[-1]; v = (l.vertex_index // k) / Z
        uv.data[l.index].uv = (u if side > 0 else 1 - u, 1 - v)
    finish(o, material, base, smooth=80)


block(1, RIGHT); block(-1, LEFT)
page('heroBook:rightPage', 1, RIGHT, M_right); page('heroBook:leftPage', -1, LEFT, M_left)


def leaf_weights(c):
    # Bind-pose distance from the gutter, found from the nearest path point.
    d = (leaf_path[:, 0] - c.x) ** 2 + (leaf_path[:, 1] - c.z) ** 2; s = leaf_len[int(np.argmin(d))]
    mid = (cuts[:-1] + cuts[1:]) / 2; i = int(np.clip(np.searchsorted(mid, s) - 1, 0, LEAF_BONES - 1)); j = min(i + 1, LEAF_BONES - 1)
    if i == j or s <= mid[0]: return [(f'b_leaf{0 if s <= mid[0] else i}', 1)]
    f = min(1, (s - mid[i]) / (mid[j] - mid[i])); return [(f'b_leaf{i}', 1 - f), (f'b_leaf{j}', f)]


for name, material, up in (('leafFront', M_front, True), ('leafBack', M_back, False)):
    V, F = [], []; k = len(leaf_path)
    side = leaf_path if up else profile(RIGHT, .0003, 16, 8)  # a sheet has two sides
    for z in (-PAGE_D + .0004, 0, PAGE_D - .0004): V += [(x, y, z) for x, y in side]
    for j in range(2):
        for i in range(k - 1): a = j * k + i; q = (a, a + k, a + k + 1, a + 1); F.append(q if up else q[::-1])
    o = mesh(name, V, F, fix=False); uv = o.data.uv_layers.new(name='UVMap')
    for l in o.data.loops:
        u = leaf_len[l.vertex_index % k] / leaf_len[-1]
        uv.data[l.index].uv = (u if up else 1 - u, 1 - (l.vertex_index // k) / 2)
    finish(o, material, leaf_weights, smooth=80)

# Striped silk bands that close the two ends of the spine.
V, F = [], []
for e in (-1, 1):
    for s in range(11):
        t = s / 5 - 1
        for i in range(6): a = i * math.tau / 6; V.append((t * .0085, .0002 + .0016 * (1 - abs(t)) + .0011 * math.sin(a), e * (PAGE_D + .0003) + .0011 * math.cos(a)))
for e in range(2):
    for s in range(10):
        for i in range(6): a = e * 66 + s * 6; j = (i + 1) % 6; F.append((a + i, a + j, a + 6 + j, a + 6 + i))
finish(mesh('headband', V, F), M_band, base)

# Bookmark ribbon: down the gutter and over the foot of the book.
path = []
for a, b in zip(RIBBON, RIBBON[1:]):
    n = 4 if b[2] > .11 or b[2] < -.1 else 2
    for i in range(n): path.append(np.array(a) + (np.array(b) - np.array(a)) * i / n)
path.append(np.array(RIBBON[-1])); path = np.array(path)
for _ in range(2): path[1:-1] = (path[:-2] + 2 * path[1:-1] + path[2:]) / 4
V, F = [], []; RW = .0045
for i, p in enumerate(path):
    notch = .006 if i == len(path) - 1 else 0
    for q, w in enumerate((-1, 0, 1)): V.append((p[0] + w * RW, p[1] + .0004 * (1 - abs(w)) + .0045 * abs(w) * (1 if p[2] < .139 else max(0, 1 - (p[2] - .139) / .006)), p[2] - (notch if w == 0 else 0)))
for i in range(len(path) - 1):
    for q in (0, 1): a = 3 * i + q; F.append((a, a + 3, a + 4, a + 1))
def ribbon_weights(c):
    z = -c.y; joints = [RIBBON[2][2], RIBBON[3][2], RIBBON[4][2]]; i = sum(z > j for j in joints)
    return [('b_base' if i == 0 else f'b_ribbon{i - 1}', 1)]
ribbon = mesh('heroBook:ribbon', V, F); finish(ribbon, M_ribbon, ribbon_weights, smooth=80); set_uv(ribbon, lambda c, n: (c.x / .009 + .5, c.z / .009))

# Where the site puts the text: the middle of the flat part of the right page.
flat_len = (EDGE - FLAT) / math.cos(SLOPE)
mark = bpy.data.objects.new('heroBook:page', None); bpy.context.collection.objects.link(mark); mark.parent = rig
cx = (FLAT + EDGE) / 2; cy = RIGHT - math.tan(SLOPE) * (EDGE - FLAT) / 2
mark.location = P(cx, cy, 0); mark.rotation_euler = (0, SLOPE, 0)
print('PAGE', 'centre', [round(cx, 5), round(cy, 5), 0], 'width', round(flat_len, 4), 'depth', round(2 * PAGE_D, 4), 'slope', round(SLOPE, 5))

# --- clips ----------------------------------------------------------------------
bpy.context.scene.render.fps = 30; rig.animation_data_create()
ease = lambda t: t * t * t * (t * (6 * t - 15) + 10)
left_path = profile(LEFT, .0005, 16, 8)
def angles(path):
    out = []
    for i in range(LEAF_BONES): a, b = at(path, cuts[i]), at(path, cuts[i + 1]); out.append(math.atan2(b[1] - a[1], b[0] - a[0]))
    return np.array(out)
rest, turned = angles(leaf_path), math.pi - angles(left_path)
LAG = .3


def turn(t):
    """The outer edge is lifted first and the rest of the leaf follows it."""
    far = np.linspace(0, 1, LEAF_BONES)
    return np.array([(turned[i] - rest[i]) * ease(min(1, max(0, (t - LAG * (1 - far[i])) / (1 - LAG)))) for i in range(LEAF_BONES)])


def clip(name, fn, frames):
    act = bpy.data.actions.new(name); rig.animation_data.action = act
    for fr in range(frames + 1):
        d = fn(fr / frames)
        for i in range(LEAF_BONES):
            pb = rig.pose.bones[f'b_leaf{i}']; pb.rotation_mode = 'QUATERNION'
            # Every bone turns about the page's own long edge.
            axis = pb.bone.matrix_local.to_3x3().inverted() @ Vector((0, -1, 0))
            pb.rotation_quaternion = Quaternion(axis, d[i] - (d[i - 1] if i else 0)); pb.keyframe_insert('rotation_quaternion', frame=fr)
    act.use_fake_user = True
    tr = rig.animation_data.nla_tracks.new(); tr.name = name; s = tr.strips.new(name, 0, act); s.name = name
    rig.animation_data.action = None


clip('open', turn, 24)
clip('close', lambda t: turn(1 - t), 24)
if os.environ.get('POSE'):
    for t in rig.animation_data.nla_tracks: t.mute = True
    for i, d in enumerate([turn(float(os.environ['POSE']))]):
        for j in range(LEAF_BONES):
            pb = rig.pose.bones[f'b_leaf{j}']; axis = pb.bone.matrix_local.to_3x3().inverted() @ Vector((0, -1, 0))
            pb.rotation_quaternion = Quaternion(axis, d[j] - (d[j - 1] if j else 0))
else:
    for pb in rig.pose.bones: pb.rotation_quaternion = (1, 0, 0, 0)
bpy.context.view_layer.update()
print('triangles', sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == 'MESH' for p in o.data.polygons), 'bones', len(arm.bones))

if os.environ.get('LOOK'):
    S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.samples = 24; S.cycles.use_denoising = True
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = .5
    l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA')); S.collection.objects.link(l); l.location = P(-.5, .5, -.3); l.data.energy = 8; l.data.size = .2
    l.rotation_euler = (-l.location).to_track_quat('-Z', 'Y').to_euler()
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(c); S.camera = c
    c.location = P(*[float(v) for v in os.environ.get('FROM', '.1,.32,.5').split(',')]); c.rotation_euler = (Vector(P(0, .0, .02)) - c.location).to_track_quat('-Z', 'Y').to_euler()
    c.data.lens = 40; S.render.resolution_x, S.render.resolution_y = 1100, 700; S.render.filepath = os.environ['LOOK']; S.view_settings.view_transform = 'AgX'
    bpy.ops.render.render(write_still=True); sys.exit()

bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'heroBook.glb'), export_format='GLB', export_animation_mode='NLA_TRACKS',
                          export_yup=True, export_image_format='JPEG', export_jpeg_quality=92)
