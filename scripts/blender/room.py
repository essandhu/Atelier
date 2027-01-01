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

Positions come from src/scene/room/layout.json, which the site also reads.
three.js (x, y, z) is Blender (x, -z, y). Changing any geometry here means
running `build` and all four bakes again, because the lightmap layout changes.
"""
import ctypes, json, math, os, random, sys, time
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector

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
brass = mat('brass', '#b08a4a', .32, 1)
trim = mat('trim', '#33201a', .6)
plaster = mat('plaster', '#cfc8bb', .95)
floor = mat('floor', '#443224', .55)
SPINES = ['#4a2b20', '#2f3d36', '#6b5a44', '#27303f', '#7a6a55', '#5a2f2a', '#39322b', '#8a7c66']
spines = [mat('spine%d' % i, c, .7) for i, c in enumerate(SPINES)]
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

# --- shell --------------------------------------------------------------------
wz = L['backWallZ']; H = L['wallHeight']
# Separate boxes that only touch leave hairline gaps when drawn, and the sky
# shows through them, so neighbours overlap by E or a little more.
E = .002
box((0, -.01, 0), (10, .02, 10), floor, 0, weight=.10)
box((1.84, H / 2, wz - .05), (4.72, H, .1), plaster, 0, weight=.7)
box((-.52, H / 2, (wz - 1.02) / 2), (.08, H, -.98 - wz), plaster, 0, weight=.6)

# --- window wall, in the window's own frame -----------------------------------
W = L['window']; pw, ph = W['paneWidth'], W['paneHeight']
bay = bpy.data.objects.new('bay', None); C.objects.link(bay)
bay.location = P(*W['position']); bay.rotation_euler = (0, 0, math.radians(W['yawDeg']))
base = -W['position'][1]; roof = H + base
hw, hh, f = pw / 2, ph / 2, .04
ox, oy = hw + f, hh + f
def wb(c, s, m, bevel=.003, weight=1.0): return box(c, s, m, bevel, bay, weight)
wb((-ox - 1.25 + E / 2, (roof + base) / 2, -.1), (2.5 + E, roof - base, .2), plaster, 0, .6)
wb((ox + .105 - E / 2, (roof + base) / 2, -.1), (.21 + E, roof - base, .2), plaster, 0)
wb((0, (roof + oy) / 2, -.1), (2 * ox, roof - oy, .2), plaster, 0, .6)
wb((0, (base - oy) / 2, -.1), (2 * ox, -oy - base, .2), plaster, 0, .6)
for s in (-1, 1):
    wb((s * (hw + f / 2), 0, -.1), (f, ph + 2 * f, .07), trim)
    wb((0, s * (hh + f / 2), -.1), (pw, f, .07), trim)
for i in range(1, W['columns']):
    wb((-hw + pw * i / W['columns'], 0, -.1), (.016, ph, .035), trim, .002)
for i in range(1, W['rows']):
    wb((0, -hh + ph * i / W['rows'], -.1), (pw, .016, .034), trim, .002)
wb((0, -oy - .015, .04), (pw + .3, .03, .22), trim)

random.seed(4)
# --- bookshelf ----------------------------------------------------------------
(bx, by, bz), (sw, sh, sd) = L['bookshelf']['position'], L['bookshelf']['size']
shelves = [.02, .45, .9, 1.35, sh - .02]
for y in shelves: box((bx, y, bz), (sw, .025, sd), trim)
for s in (-1, 1): box((bx + s * sw / 2, sh / 2, bz), (.03, sh, sd), trim)
box((bx, sh / 2, bz - sd / 2 + .005), (sw, sh, .01), trim, 0, weight=.5)
for y in shelves[:-1]:
    x = bx - sw / 2 + .03
    while x < bx + sw / 2 - .08:
        if random.random() < .1:
            x += random.uniform(.05, .14); continue
        w, h = random.uniform(.018, .045), random.uniform(.22, .34)
        box((x + w / 2, y + .0125 + h / 2, bz + .03), (w, h, random.uniform(.17, .22)),
            random.choice(spines), .003, weight=.6, segments=1)
        x += w + .001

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
    me = o.data; wood = me.materials[0] is walnut
    for uv in list(me.uv_layers): me.uv_layers.remove(uv)
    uv = me.uv_layers.new(name='UVMap')
    co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    grain = int(np.argmax(np.ptp(co, axis=0)))
    du, dv = (random.random(), random.random()) if wood else (0, 0)
    for p in me.polygons:
        n = [abs(v) for v in p.normal]; k = n.index(max(n))
        rest = [i for i in (0, 1, 2) if i != k]
        a = grain if grain in rest else rest[0]; b = [i for i in rest if i != a][0]
        for li in p.loop_indices:
            v = co[me.loops[li].vertex_index]
            uv.data[li].uv = (v[a] * (.5 if wood else 1) + du, v[b] + dv + (v[k] if wood else 0))
    tone = random.uniform(.74, 1) if wood else 1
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
    w = np.empty(len(me.polygons)); me.attributes['lmWeight'].data.foreach_get('value', w)
    lm = me.uv_layers['Lightmap']
    for p in me.polygons:
        for li in p.loop_indices: lm.data[li].uv *= w[p.index]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(margin=.0015, margin_method='FRACTION', rotate=True, scale=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    me.attributes.remove(me.attributes['lmWeight'])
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
bulb = L['lamp']['bulb']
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
