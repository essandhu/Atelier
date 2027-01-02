"""Make the view outside the window for each time of day.

Usage, from the repo root (needs numpy and Pillow; the Blender venv has both):
  python scripts/blender/window_view.py <download-dir>

Starts from one Poly Haven panorama over the rooftops of Rome, kept in
<download-dir> outside the repo, and writes public/scene/view/<state>.webp.
The photo gives the shapes. The sky is replaced by the colours the room is lit
with, and the city is relit to match: haze by day, a low sun in the evening,
and lit windows at night. Everything is out of focus, as it would be behind a
desk in focus. Source and licence are listed in CREDITS.md.
"""
import os, sys, urllib.request
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'public/scene/view')
NAME = 'belvedere'
SOURCE = f'https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/{NAME}.jpg'
W, H = 1536, 988                # 7 x 4.5 m in the scene
CENTRE, SPAN = 6900, 3150       # part of the panorama that is used
HORIZON = .575                  # height of the horizon in the result, from the top

to_linear = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
to_srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - .055)
hexa = lambda h: to_linear(np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255)
luma = lambda c: c @ np.array([.2126, .7152, .0722])
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def convolve(a, kernel):
    """Blur by a kernel the size of the picture, centred in it."""
    k = np.fft.rfft2(np.fft.ifftshift(kernel / kernel.sum()))
    return np.fft.irfft2(np.fft.rfft2(a, axes=(0, 1)) * (k if a.ndim == 2 else k[..., None]), (H, W), axes=(0, 1))


RADIUS = np.hypot(*np.meshgrid(np.arange(W) - W // 2, np.arange(H) - H // 2))
blur = lambda a, r: convolve(a, np.exp(-RADIUS ** 2 / (2 * r * r)))
# A round aperture opens bright points into discs.
bokeh = lambda a, r: convolve(a, np.clip(r + .5 - RADIUS, 0, 1))


file = os.path.join(sys.argv[1], NAME + '.jpg')
if not os.path.exists(file):
    request = urllib.request.Request(SOURCE, headers={'User-Agent': 'atelier-build'})
    with urllib.request.urlopen(request) as r, open(file, 'wb') as f: f.write(r.read())
pano = np.roll(np.asarray(Image.open(file).convert('RGB')), 4096 - CENTRE, 1)
tall = int(SPAN * H / W); y0 = int(2048 - HORIZON * tall)
crop = Image.fromarray(pano[y0:y0 + tall, 4096 - SPAN // 2:4096 + SPAN // 2]).resize((W, H), Image.LANCZOS)
photo = to_linear(np.asarray(crop).astype(np.float64) / 255)

rows = np.linspace(0, 1, H)[:, None]
grey = luma(photo); warm = photo[..., 0] - photo[..., 2]
# Sky is bright and not warm, and only found above the horizon.
sky = step(.2, .34, grey) * (1 - step(.02, .1, warm)) * (1 - step(HORIZON - .02, HORIZON + .005, rows))
sky = np.clip(blur(sky, 1.2), 0, 1)
cloud = blur(grey, 9); cloud = (cloud - blur(grey, 70)) * sky
# Trees are dark and not reddish. They stand close by, in front of the haze.
trees = np.clip(blur((grey < .13) * (warm < .05) * (1 - sky), 7) * 2 - .5, 0, 1)
depth = np.exp(-np.abs(rows - HORIZON) / .05) * (1 - .85 * trees)   # the city is farthest at the horizon
rng = np.random.default_rng(5)

# Colours from low to high, which the window light of each state is based on.
STATES = {
    'morning': dict(sky=('#f3dcc8', '#c3d3ec', '#8fb0e0'), tint=(.80, .86, 1.0), light=.95, haze=.62, clouds=.5, lamps=0),
    'day': dict(sky=('#e9eef4', '#c4d9f2', '#86b0e6'), tint=(1.0, .97, .90), light=1.25, haze=.34, clouds=.7, lamps=0),
    'evening': dict(sky=('#ffb765', '#ee9a68', '#8c7196'), tint=(1.0, .56, .36), light=.62, haze=.5, clouds=.9, lamps=.25),
    'night': dict(sky=('#33406c', '#1d2747', '#0c1226'), tint=(.34, .46, .95), light=.085, haze=.25, clouds=.25, lamps=1),
}
# Windows and street lamps sit in the built-up strip below the horizon.
lamps = np.zeros((H, W, 3))
for _ in range(330):
    x = int(rng.integers(0, W)); y = int((HORIZON + .006 + abs(rng.normal(0, .035))) * H)
    if y >= H or sky[y, x] > .2 or trees[y, x] > .35: continue
    colour = np.array([1, .58, .22]) if rng.random() < .8 else np.array([1, .82, .6])
    lamps[y:y + 2, x:x + 2] += colour * rng.uniform(.3, 1) ** 2 * 26

os.makedirs(OUT, exist_ok=True)
for state, s in STATES.items():
    low, middle, high = map(hexa, s['sky'])
    t = np.clip((HORIZON - rows) / HORIZON, 0, 1)[..., None]
    air = np.where(t < .35, low + (middle - low) * (t / .35), middle + (high - middle) * ((t - .35) / .65))
    air = np.broadcast_to(air, photo.shape) * (1 + s['clouds'] * cloud / max(1e-3, np.abs(cloud).max()))[..., None]
    city = photo * np.array(s['tint']) * s['light'] * 1.5
    haze = (s['haze'] * depth)[..., None]
    city = city * (1 - haze) + low * haze * .9
    view = city * (1 - sky[..., None]) + air * sky[..., None]
    view = bokeh(view, 4.5) + bokeh(lamps * s['lamps'], 5.5)
    im = Image.fromarray((np.clip(to_srgb(view), 0, 1) * 255 + rng.random(view.shape)).clip(0, 255).astype(np.uint8))
    path = os.path.join(OUT, state + '.webp'); im.save(path, quality=82, method=6)
    print(path, os.path.getsize(path) // 1024, 'KB')
