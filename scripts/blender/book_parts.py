"""Parts shared by the scripts that build books: textures and materials.

Import bpy before this module. Every function that draws something random takes
its generator, so a rebuilt book comes out the same.
"""
import bpy
import numpy as np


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


def noise(rng, n, sx, sy):
    """Tiling noise with features about sx by sy pixels."""
    fx, fy = np.meshgrid(np.fft.fftfreq(n), np.fft.fftfreq(n))
    a = np.fft.ifft2(np.fft.fft2(rng.standard_normal((n, n))) * np.exp(-2 * np.pi ** 2 * ((fx * sx) ** 2 + (fy * sy) ** 2))).real
    return a / a.std()


srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - .055)


def page_edges(rng, n=1024):
    """The cut edge of a block of pages: thin uneven sheets, in sections."""
    rows = np.arange(n)
    sheet = np.interp(rows, np.sort(rng.uniform(0, n, 190)), rng.random(190))
    gaps = np.zeros(n); gaps[rng.integers(0, n, 70)] = rng.uniform(.3, 1, 70)
    for c in np.linspace(0, n, 12)[1:-1]: gaps[int(c + rng.integers(-9, 9))] = 1.3
    gaps = gaps + .4 * (np.roll(gaps, 1) + np.roll(gaps, -1))
    drift = noise(rng, n, 160, 3) * .5 + noise(rng, n, 30, 1.2) * .35
    h = sheet[:, None] * .6 - gaps[:, None] + drift * .22
    tone = np.clip(.9 + .07 * sheet[:, None] - .34 * np.clip(gaps, 0, 1.3)[:, None] + .035 * drift + .03 * noise(rng, n, 120, 120), .3, 1)
    return srgb(np.array([.74, .64, .47]) * tone[..., None]), normal(h, .9)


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
