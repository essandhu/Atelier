"""Shared by the scripts that build the smaller objects.

Everything is written in three.js axes (X right, Y up, Z towards the visitor)
and in metres. three.js (x, y, z) is Blender (x, -z, y).

Set LOOK=<file.png> to get a picture of the object instead of its GLB. FROM
and AT ("x,y,z") place the camera, and POSE (0 to 1) picks a moment of `open`.
"""
import bpy, bmesh, math, os, sys  # bpy first: it provides bmesh
import numpy as np
from mathutils import Vector

P = lambda x, y, z: (x, -z, y)
T = lambda c: Vector((c.x, c.z, -c.y))  # and back
MATERIALS = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'public/scene/textures')


def start():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 30


def empty(name, parent=None, at=(0, 0, 0)):
    o = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(o)
    o.parent = parent; o.location = P(*at)
    return o


def material(name, colour, rough=.6, metal=0, both_sides=False, image=None, normal=None, normal_strength=1):
    """`colour` is an sRGB hex. The site swaps `walnut` for its scanned maps."""
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree
    b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
    def tex(i): n = t.nodes.new('ShaderNodeTexImage'); n.image = i; return n
    rgb = [int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    b.inputs['Base Color'].default_value = (*[c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in rgb], 1)
    if image: t.links.new(tex(image).outputs[0], b.inputs['Base Color'])
    if normal:
        q = t.nodes.new('ShaderNodeNormalMap'); q.inputs[0].default_value = normal_strength
        t.links.new(tex(normal).outputs[0], q.inputs['Color']); t.links.new(q.outputs[0], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    m.use_backface_culling = not both_sides
    return m


def walnut():
    m = material('walnut', '#4a2f1c', .45)
    if os.environ.get('LOOK'):  # only for pictures: the site brings its own copy
        t = m.node_tree; n = t.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(os.path.join(MATERIALS, 'walnut/albedo.webp'))
        t.links.new(n.outputs[0], next(b for b in t.nodes if b.type == 'BSDF_PRINCIPLED').inputs['Base Color'])
    return m


def select(*objects):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects: o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def mesh(name, verts, faces, mat, parent=None, at=(0, 0, 0), bevel=0, segments=1, smooth=35, outward=True, uv=None):
    """`uv` is a list with one (u, v) for each vertex, or a function of (position, normal)."""
    me = bpy.data.meshes.new(name); me.from_pydata([P(*v) for v in verts], [], faces); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if outward:
        b = bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free()
    me.materials.append(mat)
    if bevel:
        m = o.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = segments; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(40)
        select(o); bpy.ops.object.modifier_apply(modifier='b')
    layer = me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        p.use_smooth = True
        for li in p.loop_indices:
            vi = me.loops[li].vertex_index
            layer.data[li].uv = (0, 0) if uv is None else uv(T(me.vertices[vi].co), T(p.normal)) if callable(uv) else uv[vi]
    me.set_sharp_from_angle(angle=math.radians(smooth))
    o.parent = parent; o.location = P(*at)
    return o


def grain(rng, along=0, scale=(2, 4)):
    """Coordinates for the walnut scan. Grain runs along the given axis, and
    every part starts somewhere else in the scan."""
    du, dv = rng.random(2)
    def uv(c, n):
        k = max(range(3), key=lambda i: abs(n[i])); rest = [i for i in range(3) if i != k]
        a = along if along in rest else rest[0]; b = next(i for i in rest if i != a)
        return (c[a] * scale[0] + du, c[b] * scale[1] + c[k] * scale[1] + dv)
    return uv


def box(name, size, mat, parent=None, at=(0, 0, 0), **kw):
    x, y, z = (s / 2 for s in size)
    V = [(a, b, c) for a in (-x, x) for b in (-y, y) for c in (-z, z)]
    return mesh(name, V, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mat, parent, at, **kw)


def lathe(name, outline, mat, parent=None, at=(0, 0, 0), segments=24, smooth=35, along='y', uv=None):
    """Turns an outline of (radius, height) points. List a closed shape so that
    the outside is on the right when walking along it from bottom to top."""
    V, F, where = [], [], []
    turn = {'y': lambda r, h, c, s: (r * s, h, r * c), 'x': lambda r, h, c, s: (h, r * c, r * s), 'z': lambda r, h, c, s: (r * c, r * s, h)}[along]
    rows = []
    for r, h in outline:
        if r < 1e-6: rows.append([len(V)]); V.append(turn(0, h, 1, 0)); where.append((0, h)); continue
        rows.append(list(range(len(V), len(V) + segments)))
        for i in range(segments): a = i * math.tau / segments; V.append(turn(r, h, math.cos(a), math.sin(a))); where.append((r, h))
    for a, b in zip(rows, rows[1:]):
        for i in range(segments):
            j = (i + 1) % segments
            quad = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
            F.append(tuple(dict.fromkeys(quad)))
    return mesh(name, V, F, mat, parent, at, smooth=smooth, outward=False, uv=uv)


def sweep(name, path, ring, mat, parent=None, at=(0, 0, 0), closed=False, up=(0, 0, 1), smooth=35, size=None, uv=None):
    """Drags an outline of (side, up) points along a path."""
    path = [np.array(p, float) for p in path]; n, k = len(path), len(ring); V, F = [], []; u = np.array(up, float)
    for i, p in enumerate(path):
        d = path[(i + 1) % n] - path[i - 1] if closed or 0 < i < n - 1 else path[min(i + 1, n - 1)] - path[max(i - 1, 0)]
        d /= np.linalg.norm(d); u = u - d * (u @ d); u /= np.linalg.norm(u); s = np.cross(d, u); f = size[i] if size else 1
        V += [tuple(p + f * (a * s + b * u)) for a, b in ring]
    for i in range(n if closed else n - 1):
        for j in range(k): a, b = i * k, (i + 1) % n * k; F.append((a + j, a + (j + 1) % k, b + (j + 1) % k, b + j))
    if not closed: F += [tuple(range(k)), tuple(range((n - 1) * k, n * k))]
    return mesh(name, V, F, mat, parent, at, smooth=smooth, uv=uv)


circle = lambda r, n: [(r * math.cos(i * math.tau / n), r * math.sin(i * math.tau / n)) for i in range(n)]


def curve(points, steps=6):
    """A smooth line through the points (Catmull-Rom)."""
    p = [np.array(q, float) for q in points]; p = [2 * p[0] - p[1]] + p + [2 * p[-1] - p[-2]]; out = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        out += [.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for t in np.arange(steps) / steps]
    return out + [p[-2]]


def join(name, *objects):
    """Parts with one parent become one mesh whose origin is the parent's."""
    parent = objects[0].parent
    for o in objects: o.data.transform(o.matrix_basis); o.matrix_basis.identity()
    select(*objects); bpy.ops.object.join(); o = bpy.context.object; o.name = o.data.name = name; o.parent = parent
    return o


smoothstep = lambda t: (lambda x: x * x * x * (x * (6 * x - 15) + 10))(min(1, max(0, t)))


def clips(moves, seconds, closing=None):
    """`moves` gives for each object a function of time (0 closed, 1 open) that
    returns (offset, rotation about X in radians)."""
    home = {o: o.location.copy() for o in moves}
    def pose(o, t):
        offset, angle = moves[o](t); o.location = home[o] + Vector(P(*offset)); o.rotation_euler = (angle, 0, 0)
    if os.environ.get('LOOK'):
        for o in moves: pose(o, float(os.environ.get('POSE', 0)))
        return
    for name, length, at in (('open', seconds, lambda t: t), ('close', closing or seconds, lambda t: 1 - t)):
        frames = round(length * 30)
        for o in moves:
            o.animation_data_create(); act = bpy.data.actions.new(f'{name}-{o.name}'); o.animation_data.action = act
            for f in range(frames + 1):
                pose(o, at(f / frames)); o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_euler', frame=f)
            tr = o.animation_data.nla_tracks.new(); tr.name = name; st = tr.strips.new(name, 0, act); st.name = name; st.extrapolation = 'NOTHING'; o.animation_data.action = None
    # Outside both clips, so the model is saved closed.
    bpy.context.scene.frame_start = -9; bpy.context.scene.frame_set(-9)
    for o in moves: pose(o, 0)


def finish(file, image_format='WEBP'):
    bpy.context.view_layer.update()
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    count = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons)
    corners = np.array([T(o.matrix_world @ v.co) for o in meshes for v in o.data.vertices]); low, high = corners.min(0), corners.max(0)
    print(os.path.basename(file), 'triangles', sum(map(count, meshes)), {o.name: count(o) for o in meshes}, 'size', np.round(high - low, 4), 'from', np.round(low, 4))
    if os.environ.get('LOOK'): return picture(low, high)
    bpy.ops.export_scene.gltf(filepath=os.path.abspath(file), export_format='GLB', export_animation_mode='NLA_TRACKS', export_yup=True, export_current_frame=True,
                              export_image_format=image_format, export_image_quality=88)


def picture(low, high):
    S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.samples = 20; S.cycles.use_denoising = True
    at = lambda key, fallback: np.array([float(v) for v in os.environ[key].split(',')]) if os.environ.get(key) else np.array(fallback)
    centre = (low + high) / 2; size = max(high - low); aim = at('AT', centre); eye = at('FROM', centre + np.array([-.5, .7, 2]) * size)
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; t = w.node_tree
    n = t.nodes.new('ShaderNodeTexEnvironment'); n.image = bpy.data.images.load(os.path.join(os.path.dirname(MATERIALS), 'lightmaps/day.hdr')); t.links.new(n.outputs[0], t.nodes['Background'].inputs[0])
    l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA')); S.collection.objects.link(l); l.location = P(*(centre + np.array([-1.5, 2, 1]) * size)); l.data.size = size
    l.data.energy = 60 * size ** 2; l.rotation_euler = (Vector(P(*centre)) - l.location).to_track_quat('-Z', 'Y').to_euler()
    if not os.environ.get('BARE'):
        bpy.ops.mesh.primitive_plane_add(size=size * 8, location=P(centre[0], low[1] - .0005, centre[2])); bpy.context.object.data.materials.append(material('ground', '#6b4a33', .6))
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(c); S.camera = c; c.data.clip_start = .001
    c.location = P(*eye); c.rotation_euler = (Vector(P(*aim)) - c.location).to_track_quat('-Z', 'Y').to_euler(); c.data.lens = 50
    S.render.resolution_x, S.render.resolution_y = 800, 600; S.view_settings.view_transform = 'AgX'; S.render.filepath = os.path.abspath(os.environ['LOOK'])
    bpy.ops.render.render(write_still=True)
