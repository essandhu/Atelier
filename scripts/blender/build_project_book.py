"""Build projectBook.glb: the one rigged book every project shares.

Usage (Blender as a Python module, `pip install bpy`), from the repo root:
  python scripts/blender/build_project_book.py public/scene/models
  node scripts/asset-pipeline/compress-geometry.mjs

The site colours each copy and adds its cloth, leather or paper, its gilding
and its title, so the binding itself has no texture here. It carries two sets
of coordinates instead:
  UV 1  the binding material, in units of 0.2 m
  UV 2  the stamp: the cover fills the top 80 % and the spine the bottom 15 %,
        upright when the spine faces the reader (see stamp.ts)

three.js axes: X spine length .20, Y thickness .022, Z page width .16, spine at
-Z. three.js (x, y, z) is Blender (x, -z, y), so the spine is at Blender +Y.
"""
import bpy, bmesh, math, os, sys  # bpy first: it provides bmesh
import numpy as np
from mathutils import Quaternion

OUT = sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
W, T, D = .20, .022, .16
BOARD = .0027       # cover board thickness
SQUARE = .0035      # how far the boards stand proud of the pages
GROOVE = .0075      # width of the hinge groove beside the spine
TILE = .2
COVER_V, SPINE_V = .2, .15
rng = np.random.default_rng(7)


# --- textures -------------------------------------------------------------------
def image(name, arr, data=False):
    h, w = arr.shape[:2]
    im = bpy.data.images.new(name, w, h, alpha=False)
    if data: im.colorspace_settings.name = 'Non-Color'
    px = np.ones((h, w, 4), np.float32); px[..., :3] = np.clip(arr, 0, 1)
    im.pixels.foreach_set(px.ravel()); im.pack()
    return im


def normal(h, s):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s
    n = np.dstack([-gx, -gy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * .5 + .5


def noise(n, sx, sy):
    """Tiling noise with features about sx by sy pixels."""
    fx, fy = np.meshgrid(np.fft.fftfreq(n), np.fft.fftfreq(n))
    a = np.fft.ifft2(np.fft.fft2(rng.standard_normal((n, n))) * np.exp(-2 * np.pi ** 2 * ((fx * sx) ** 2 + (fy * sy) ** 2))).real
    return a / a.std()


srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - .055)


def page_edges(n=1024):
    """The cut edge of a block of pages: thin uneven sheets, in sections."""
    rows = np.arange(n)
    sheet = np.interp(rows, np.sort(rng.uniform(0, n, 190)), rng.random(190))
    gaps = np.zeros(n); gaps[rng.integers(0, n, 70)] = rng.uniform(.3, 1, 70)
    for c in np.linspace(0, n, 12)[1:-1]: gaps[int(c + rng.integers(-9, 9))] = 1.3
    gaps = gaps + .4 * (np.roll(gaps, 1) + np.roll(gaps, -1))
    drift = noise(n, 160, 3) * .5 + noise(n, 30, 1.2) * .35
    h = sheet[:, None] * .6 - gaps[:, None] + drift * .22
    tone = np.clip(.9 + .07 * sheet[:, None] - .34 * np.clip(gaps, 0, 1.3)[:, None] + .035 * drift + .03 * noise(n, 120, 120), .3, 1)
    return srgb(np.array([.74, .64, .47]) * tone[..., None]), normal(h, .9)


def marbled(n=1024):
    """Combed marbled endpaper: rows of small arches in quiet, close tones.

    It sits beside the text a visitor is reading, so it must not compete. It is
    stored in greys and the site tints it per book."""
    y, x = np.mgrid[0:n, 0:n] / n
    wander = .0035 * noise(n, 50, 50) + .0016 * noise(n, 16, 16)
    column = x * 26 + .12 * noise(n, 90, 90)
    arch = .026 * np.abs(np.sin(np.pi * column)) ** .8
    v = (y + arch + wander) * 34
    row = np.floor(v).astype(int) % 34; f = v % 1
    inks = np.array([.60, .82, .70, .90, .64, .78, .95, .58, .86, .72])
    a, b = inks[row % 10], inks[((row + 1) % 34) % 10]
    mix = np.clip((f - .82) / .18, 0, 1); mix = mix * mix * (3 - 2 * mix)
    tone = a * (1 - mix) + b * mix + .012 * noise(n, 1, 1)
    return srgb(np.repeat(np.clip(tone, .05, 1)[..., None] * .8, 3, 2))


edge_albedo, edge_normal = page_edges()
I_edge, I_edge_n = image('pageEdge', edge_albedo), image('pageEdgeNormal', edge_normal, True)
I_marble = image('endpaper', marbled())


def mat(name, albedo, nrm=None, rough=.9):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree
    p = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
    def tex(i): n = t.nodes.new('ShaderNodeTexImage'); n.image = i; return n
    if isinstance(albedo, tuple): p.inputs['Base Color'].default_value = (*albedo, 1)
    else: t.links.new(tex(albedo).outputs[0], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = rough
    if nrm:
        q = t.nodes.new('ShaderNodeNormalMap'); t.links.new(tex(nrm).outputs[0], q.inputs['Color']); t.links.new(q.outputs[0], p.inputs['Normal'])
    m.use_backface_culling = False
    return m


M_binding = mat('binding', (.12, .1, .09), rough=.8)
M_edges = mat('pageEdge', I_edge, I_edge_n)
M_paper = mat('paper', (.80, .73, .58), rough=.95)
M_marble = mat('endpaper', I_marble, rough=.7)
M_band = mat('headband', (.62, .47, .25), rough=.8)

# --- rig: the armature is the root node -------------------------------------------
arm = bpy.data.armatures.new('projectBook'); rig = bpy.data.objects.new('projectBook', arm)
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
sy = D / 2 - .002; top = T / 2 - BOARD / 2


def bone(n, h, t, par=None):
    e = arm.edit_bones.new(n); e.head = h; e.tail = t; e.roll = 0
    if par: e.parent = arm.edit_bones[par]


bone('b_base', (0, 0, -T / 2), (0, -.03, -T / 2))
bone('b_spine', (0, sy, -T / 2 + BOARD / 2), (0, sy, top), 'b_base')
bone('b_cover', (0, sy, top), (0, sy - .05, top), 'b_spine')
LZ = T / 2 - BOARD - .0002; L = (D - .014) / 5
for i in range(5):
    bone(f'b_leaf{i}', (0, sy - .004 - L * i, LZ), (0, sy - .004 - L * (i + 1), LZ), f'b_leaf{i-1}' if i else 'b_base')
bpy.ops.object.mode_set(mode='OBJECT')


# --- mesh helpers -------------------------------------------------------------------
def mesh(name, v, f):
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    b = bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free()
    return o


def finish(o, m, weights, bevel=0, segments=3, smooth=40):
    o.data.materials.append(m)
    if bevel:
        x = o.modifiers.new('b', 'BEVEL'); x.width = bevel; x.segments = segments; x.limit_method = 'ANGLE'
        bpy.context.view_layer.objects.active = o; o.select_set(True)
        bpy.ops.object.modifier_apply(modifier='b'); o.select_set(False)
    for poly in o.data.polygons: poly.use_smooth = True
    o.data.set_sharp_from_angle(angle=math.radians(smooth))
    for v in o.data.vertices:
        for n, w in weights(v.co):
            if w > 0: (o.vertex_groups.get(n) or o.vertex_groups.new(name=n)).add([v.index], w, 'REPLACE')
    o.parent = rig; z = o.modifiers.new('a', 'ARMATURE'); z.object = rig
    return o


def slab(name, hw, y0, y1, z0, z1, corner, steps=4):
    """A flat board with its two fore-edge corners rounded off."""
    ring = [(hw, y1), (-hw, y1)]
    for cx, a0 in ((-hw + corner, math.pi), (hw - corner, 1.5 * math.pi)):
        for i in range(steps + 1):
            a = a0 + i * math.pi / 2 / steps
            ring.append((cx + corner * math.cos(a), y0 + corner + corner * math.sin(a)))
    n = len(ring)
    V = [(x, y, z) for z in (z0, z1) for x, y in ring]
    return mesh(name, V, [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)])


def binding_uvs(o, arc=None):
    """UV 1 follows the surface in metres; UV 2 places the gilding."""
    a = o.data.uv_layers.new(name='UVMap'); b = o.data.uv_layers.new(name='Stamp')
    for p in o.data.polygons:
        for li in p.loop_indices:
            c = o.data.vertices[o.data.loops[li].vertex_index].co
            if arc:
                s = arc(c)
                a.data[li].uv = ((W / 2 - c.x) / TILE, s / TILE)
                b.data[li].uv = ((W / 2 - c.x) / W, (c.z / T + .5) * SPINE_V)
            else:
                n = p.normal
                u, v = (c.x, c.y) if abs(n.z) > .5 else ((c.x, c.y + c.z) if abs(n.y) > abs(n.x) else (c.x + c.z, c.y))
                a.data[li].uv = (u / TILE + .5, v / TILE)
                b.data[li].uv = (c.x / W + .5, COVER_V + (c.y / D + .5) * (1 - COVER_V))


# --- binding ------------------------------------------------------------------------
hinge = sy - GROOVE
back = slab('projectBook:back', W / 2, -D / 2, hinge, -T / 2, -T / 2 + BOARD, .0022)
cover = slab('projectBook:cover', W / 2, -D / 2, hinge, T / 2 - BOARD, T / 2, .0022)
# Cloth over the back of the pages: a rounded spine with a pressed groove on
# each side, where the boards swing.
R = T / 2 - .0004; n = 16; prof = []
def groove(sign):
    pts = [(hinge - .0012, T / 2 - .0005), (hinge + .0006, T / 2 - .0011), (hinge + .0022, T / 2 - .0021),
           (hinge + .0038, T / 2 - .0021), (hinge + .0052, T / 2 - .0011), (hinge + .0062, R - .0001)]
    return [(y, sign * z) for y, z in pts]
prof += groove(-1)
for i in range(n + 1):
    t = -math.pi / 2 + math.pi * i / n
    prof.append((sy - .0008 + math.cos(t) * .0036, math.sin(t) * R * (1 if abs(math.sin(t)) > .98 else 1)))
prof += groove(1)[::-1]
length = [0]
for a, b in zip(prof, prof[1:]): length.append(length[-1] + math.dist(a, b))
def arc(c): return length[min(range(len(prof)), key=lambda i: (prof[i][0] - c.y) ** 2 + (prof[i][1] - c.z) ** 2)]
V, F = [], []; m = len(prof); XS = 8
thick = .0009
inner = []
for i, (y, z) in enumerate(prof):
    ya, za = prof[max(0, i - 1)]; yb, zb = prof[min(m - 1, i + 1)]; d = math.dist((ya, za), (yb, zb)) or 1
    inner.append((y - (zb - za) / d * thick, z + (yb - ya) / d * thick))
ring = prof + inner[::-1]; k = len(ring)
for s in range(XS + 1):
    for y, z in ring: V.append((-W / 2 + W * s / XS, y, z))
for s in range(XS):
    for i in range(k): j = (i + 1) % k; F.append((s * k + i, s * k + j, (s + 1) * k + j, (s + 1) * k + i))
for s in (0, XS):  # end caps, as strips so the curved outline stays clean
    for i in range(m - 1): F.append((s * k + i, s * k + i + 1, s * k + k - 2 - i, s * k + k - 1 - i))
spine = mesh('projectBook:spine', V, F)

# --- pages --------------------------------------------------------------------------
hw = W / 2 - SQUARE; z0, z1 = -T / 2 + BOARD + .0001, T / 2 - BOARD - .0004; Zs = 10
V, F = [], []
for zi in range(Zs + 1):
    q = zi / Zs * 2 - 1; z = z0 + (z1 - z0) * zi / Zs
    yf = -D / 2 + SQUARE + .0022 * (1 - q * q); yb = sy - .0035 + .0018 * (1 - q * q)
    V += [(x, y, z) for x, y in ((-hw, yf), (hw, yf), (hw, yb), (-hw, yb))]
for zi in range(Zs):
    a = 4 * zi
    for i in range(4): j = (i + 1) % 4; F.append((a + i, a + j, a + 4 + j, a + 4 + i))
F += [(3, 2, 1, 0), tuple(4 * Zs + i for i in range(4))]
pages = mesh('projectBook:pages', V, F)
uv = pages.data.uv_layers.new(name='UVMap')
for p in pages.data.polygons:
    for li in p.loop_indices:
        c = pages.data.vertices[pages.data.loops[li].vertex_index].co
        if abs(p.normal.z) < .7: uv.data[li].uv = ((c.x if abs(p.normal.y) > .5 else c.y + .31) * 5, (c.z - z0) / (z1 - z0))
        else: uv.data[li].uv = (.5, .5)
# Striped silk bands that close the two ends of the spine.
V, F = [], []
for sgn in (-1, 1):
    for s in range(9):
        z = (z0 + .0006) + (z1 - z0 - .0012) * s / 8; q = s / 4 - 1; y = sy - .0026 + .0018 * (1 - q * q)
        for i in range(6): a = i * math.tau / 6; V.append((sgn * (hw + .0004) + .0009 * math.cos(a), y + .0009 * math.sin(a), z))
for e in range(2):
    for s in range(8):
        for i in range(6): a = e * 54 + s * 6; j = (i + 1) % 6; F.append((a + i, a + j, a + 6 + j, a + 6 + i))
band = mesh('headband', V, F)


def sheet(name, z, half, y0, y1, segs, axis=1):
    V, F = [], []
    for s in range(segs + 1): y = y0 + (y1 - y0) * s / segs; V += [(-half, y, z), (half, y, z)]
    for s in range(segs): a = 2 * s; F.append((a, a + 2, a + 3, a + 1))
    o = mesh(name, V, F); uv = o.data.uv_layers.new(name='UVMap')
    for l in o.data.loops: c = o.data.vertices[l.vertex_index].co; uv.data[l.index].uv = (c.x / W + .5, c.y / W + .5)
    return o


fore = -D / 2 + SQUARE + .0006
page = sheet('projectBook:page', T / 2 - BOARD - .0003, hw, sy - .004, fore, 1)
leaf = sheet('leaf', LZ, hw, sy - .004, fore, 20)          # the free endpaper, turned with the cover
paste = sheet('pastedown', T / 2 - BOARD - .00005, hw + .0006, hinge - .0002, fore - .0006, 1)  # its other half, glued to the board

binding_uvs(back); binding_uvs(cover); binding_uvs(spine, arc)
one = lambda n: (lambda c: [(n, 1)])
finish(back, M_binding, one('b_base'), .0009); finish(cover, M_binding, one('b_cover'), .0009)


def spine_weights(c):
    t = (c.z + T / 2) / T
    if c.y < hinge + .0008: return [('b_cover' if c.z > 0 else 'b_base', 1)]
    return [('b_base', max(0, 1 - 2 * t)), ('b_spine', 1 - abs(2 * t - 1)), ('b_cover', max(0, 2 * t - 1) * .6)]


finish(spine, M_binding, spine_weights, smooth=60)
finish(pages, M_edges, one('b_base')); finish(page, M_paper, one('b_base')); finish(band, M_band, one('b_base'))
finish(paste, M_marble, one('b_cover'))


def leaf_weights(c):
    u = (sy - .004 - c.y) / L - .5; i = int(np.clip(math.floor(u), 0, 4)); f = min(max(u - i, 0), 1); j = min(i + 1, 4)
    return [(f'b_leaf{i}', 1)] if i == j else [(f'b_leaf{i}', 1 - f), (f'b_leaf{j}', f)]


finish(leaf, M_marble, leaf_weights)

# --- clips --------------------------------------------------------------------------
bpy.context.scene.render.fps = 30; rig.animation_data_create()
ease = lambda t: t * t * t * (t * (6 * t - 15) + 10)


def clip(name, fn, frames):
    act = bpy.data.actions.new(name); rig.animation_data.action = act
    for fr in range(0, frames + 1, 2):
        for b, ang in fn(fr / frames).items():
            pb = rig.pose.bones[b]; pb.rotation_mode = 'QUATERNION'
            pb.rotation_quaternion = Quaternion((1, 0, 0), ang); pb.keyframe_insert('rotation_quaternion', frame=fr)
    act.use_fake_user = True
    tr = rig.animation_data.nla_tracks.new(); tr.name = name; s = tr.strips.new(name, 0, act); s.name = name
    rig.animation_data.action = None


def pose(c, l):
    """c opens the cover, l turns the leaf that follows it, both 0 to 1."""
    lt = ease(l); curl = math.sin(math.pi * lt) * .34
    d = {'b_spine': 0, 'b_cover': math.radians(172) * ease(c), 'b_leaf0': math.radians(163) * lt + .6 * curl}
    for i in range(1, 5): d[f'b_leaf{i}'] = -curl * (.55 if i < 3 else .3)
    return d


clip('open', lambda t: pose(min(1, t / .82), min(1, max(0, (t - .22) / .78))), 36)
clip('close', lambda t: pose(1 - min(1, max(0, (t - .18) / .82)), 1 - min(1, t / .78)), 30)
for pb in rig.pose.bones: pb.rotation_quaternion = (1, 0, 0, 0)
bpy.context.view_layer.update()
print('triangles', sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == 'MESH' for p in o.data.polygons))
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'projectBook.glb'), export_format='GLB', export_animation_mode='NLA_TRACKS',
                          export_yup=True, export_image_format='JPEG', export_jpeg_quality=92)
