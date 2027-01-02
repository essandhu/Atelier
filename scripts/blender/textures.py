"""Turn CC0 material scans into the small maps the site uses.

Usage, from the repo root (needs numpy and Pillow; the Blender venv has both):
  python scripts/blender/textures.py <download-dir> [walnut|cloth|leather|paper ...]

Scans come from Poly Haven and are kept in <download-dir>, outside the repo.
Results go to public/scene/textures/<material>/. Sources and licences are
listed in CREDITS.md.

Walnut becomes three maps: albedo, normal and arm (occlusion, roughness,
metalness). Book bindings are dyed per project at runtime, so they only need
two: normal, and detail (brightness, roughness, occlusion).
"""
import os, sys, urllib.request
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'public/scene/textures')
SOURCE = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/{0}/{0}_{1}_2k.jpg'
cache = sys.argv[1]
wanted = sys.argv[2:] or ['walnut', 'cloth', 'leather', 'paper']


def scan(name, kind):
    file = os.path.join(cache, f'{name}_{kind}_2k.jpg')
    if not os.path.exists(file):
        request = urllib.request.Request(SOURCE.format(name, kind), headers={'User-Agent': 'atelier-build'})
        with urllib.request.urlopen(request) as r, open(file, 'wb') as f: f.write(r.read())
    return np.asarray(Image.open(file).convert('RGB')).astype(np.float64) / 255


to_linear = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
to_srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - .055)
luma = lambda c: c @ np.array([.2126, .7152, .0722])
hexa = lambda h: to_linear(np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255)


def save(material, name, a, size, quality):
    os.makedirs(os.path.join(OUT, material), exist_ok=True)
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).resize((size, size), Image.LANCZOS)
    path = os.path.join(OUT, material, name + '.webp')
    im.save(path, quality=quality, method=6)
    print(path, os.path.getsize(path) // 1024, 'KB', 'mean', np.round(np.asarray(im).mean((0, 1)) / 255, 3))


def spread(a, mean, contrast):
    """Move a grey map to a chosen mean and contrast."""
    return mean + (a - a.mean()) / a.std() * contrast


def walnut():
    """An oiled dark walnut: the scan's figure, deepened and recoloured."""
    c = to_linear(scan('walnut_veneer_02', 'diff'))
    c = c / c.mean((0, 1))
    # Dark streaks go darker and redder wood stays warm, as oil does to walnut.
    c = np.sign(c) * np.abs(c) ** np.array([1.35, 1.5, 1.6])
    c *= hexa('5e3a20') / c.mean((0, 1))
    save('walnut', 'albedo', to_srgb(c), 2048, 86)
    save('walnut', 'normal', scan('walnut_veneer_02', 'nor_gl'), 1024, 90)
    rough = luma(scan('walnut_veneer_02', 'rough')); ao = luma(scan('walnut_veneer_02', 'ao'))
    save('walnut', 'arm', np.dstack([ao, np.clip(spread(rough, .47, .09), .3, .9), 0 * ao]), 1024, 86)


def binding(name, colour, rough_mean, rough_contrast, source, colour_contrast):
    grey = luma(to_linear(scan(source, colour)))
    save(name, 'normal', scan(source, 'nor_gl'), 1024, 88)
    rough = luma(scan(source, 'rough')); height = luma(scan(source, 'disp'))
    # Remove slow height changes, which would read as stains.
    n = height.shape[0]; fx, fy = np.meshgrid(np.fft.fftfreq(n), np.fft.fftfreq(n))
    fine = np.fft.ifft2(np.fft.fft2(height) * (1 - np.exp(-(fx ** 2 + fy ** 2) / (2 * .012 ** 2)))).real
    save(name, 'detail', np.dstack([np.clip(spread(grey, .5, colour_contrast), .15, 1),
                                    np.clip(spread(rough, rough_mean, rough_contrast), .15, 1),
                                    np.clip(spread(fine, .8, .12), 0, 1)]), 1024, 84)


def paper():
    """Laid paper: fibres and faint wire lines. No library scan is fine enough."""
    n = 1024; rng = np.random.default_rng(3)
    def noise(sx, sy):
        fx, fy = np.meshgrid(np.fft.fftfreq(n), np.fft.fftfreq(n))
        a = np.fft.ifft2(np.fft.fft2(rng.standard_normal((n, n))) * np.exp(-2 * np.pi ** 2 * ((fx * sx) ** 2 + (fy * sy) ** 2))).real
        return a / a.std()
    fibre = noise(6, .8) * .5 + noise(.8, 5) * .5 + noise(2.5, 2.5) * .6
    wires = np.sin(np.arange(n) / n * 2 * np.pi * 128)[:, None]
    h = fibre + wires * .5
    gy, gx = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * .09, (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .09
    nrm = np.dstack([-gx, -gy, np.ones_like(h)]); nrm /= np.linalg.norm(nrm, axis=2, keepdims=True)
    save('paper', 'normal', nrm * .5 + .5, 1024, 88)
    cloudy = noise(60, 60)
    save('paper', 'detail', np.dstack([.5 + h * .018 + cloudy * .02, .86 + h * .03, .85 + h * .05]), 1024, 84)


if 'walnut' in wanted: walnut()
if 'cloth' in wanted: binding('cloth', 'col1', .82, .09, 'book_pattern', .16)
if 'leather' in wanted: binding('leather', 'coll1', .46, .09, 'leather_red_02', .11)
if 'paper' in wanted: paper()
