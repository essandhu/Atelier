"""Build globe.glb: a desk globe in the style of an old printed map.

Usage (Blender as a Python module, `pip install bpy`), from the repo root:
  python scripts/blender/build_globe.py <download-dir> public/scene/models
  node scripts/asset-pipeline/compress-geometry.mjs

The map is drawn here from Natural Earth outlines (public domain) and lettered
in EB Garamond. Both are fetched once into <download-dir>, outside the repo.

The origin is under the base. `globe:sphere` sits in a tilted axis, so turning
it about its own Y axis spins it as a real globe does. Latitude 0, longitude 0
faces +Z and east is +X, as in src/scene/globe/positions.ts.
"""
import json, math, os, sys, urllib.request
from kit import *
from mathutils import Matrix
from PIL import Image, ImageDraw, ImageFilter, ImageFont

CACHE, OUT = sys.argv[-2:]
RADIUS = .08; CENTRE = .12; TILT = math.radians(23.5)
W, H = 4096, 2048  # drawn at twice the final size
GEO = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/%s.geojson'
FONT = 'https://raw.githubusercontent.com/google/fonts/main/ofl/ebgaramond/%s%%5Bwght%%5D.ttf'


def fetch(url, name):
    os.makedirs(CACHE, exist_ok=True); file = os.path.join(CACHE, name)
    if not os.path.exists(file): urllib.request.urlretrieve(url, file)
    return file


def outlines(name):
    """Every ring or line as pixel points, and whether it is a hole."""
    for f in json.load(open(fetch(GEO % name, name + '.json')))['features']:
        g = f['geometry']
        if not g: continue
        c = g['coordinates']
        groups = {'Polygon': lambda: [c], 'MultiPolygon': lambda: c, 'LineString': lambda: [[c]], 'MultiLineString': lambda: [[r] for r in c]}[g['type']]()
        for group in groups:
            for i, line in enumerate(group): yield f['properties'], [((x + 180) / 360 * W, (90 - y) / 180 * H) for x, y, *_ in line], i > 0


def chart():
    rng = np.random.default_rng(5)
    def cloud(size):
        small = rng.random((max(2, H // size), max(2, W // size))); small[:, -1] = small[:, 0]
        return np.asarray(Image.fromarray((small * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC), float) / 255 - .5
    land = Image.new('L', (W, H)); d = ImageDraw.Draw(land)
    for _, ring, hole in outlines('ne_50m_land'): d.polygon(ring, fill=0 if hole else 255)
    for p, ring, _ in outlines('ne_50m_lakes'):
        if p.get('scalerank', 9) <= 2: d.polygon(ring, fill=0)
    near = lambda r: np.asarray(land.filter(ImageFilter.GaussianBlur(r)), float) / 255
    a = np.asarray(land, float)[..., None] / 255
    sea = np.array([44, 78, 84.]) + 26 * near(26)[..., None] * 2 * np.array([.9, 1.05, .9]) + 16 * cloud(240)[..., None] + 7 * cloud(30)[..., None]
    lat = np.abs(np.linspace(90, -90, H))[:, None, None]
    # Countries of an old map are washed in a few pale inks.
    ground = np.array([206, 178, 128.]) + 34 * cloud(330)[..., None] * np.array([.5, 1, 1.1]) + 16 * cloud(40)[..., None] + np.clip((lat - 62) / 16, 0, 1) * np.array([18, 28, 44])
    ground -= (1 - np.clip(near(9)[..., None] * 2 - 1, 0, 1)) * np.array([38, 46, 46])
    im = Image.fromarray(np.clip(sea * (1 - a) + ground * a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im, 'RGBA')
    for lon in range(-180, 181, 15): x = (lon + 180) / 360 * W; d.line([(x, H * .06), (x, H * .94)], fill=(222, 190, 120, 70), width=3)
    for y in range(-75, 76, 15): v = (90 - y) / 180 * H; d.line([(0, v), (W, v)], fill=(222, 190, 120, 70), width=3)
    for k, (y, on) in enumerate(((0, 1), (23.44, 0), (-23.44, 0), (66.56, 0), (-66.56, 0))):
        v = (90 - y) / 180 * H
        for x in range(0, W, 48): d.line([(x, v), (x + (48 if on else 28), v)], fill=(206, 148, 70, 190), width=6 if on else 4)
    for p, line, _ in outlines('ne_50m_rivers_lake_centerlines'):
        if p.get('scalerank', 9) <= 3: d.line(line, fill=(70, 96, 96, 150), width=3)
    for _, line, _ in outlines('ne_50m_admin_0_boundary_lines_land'): d.line(line, fill=(120, 62, 36, 170), width=4)
    for _, ring, _ in outlines('ne_50m_land'): d.line(ring + ring[:1], fill=(62, 40, 24, 255), width=5, joint='curve')
    def words(text, lon, y, size, spacing, ink, italic=False, stretch=1):
        font = ImageFont.truetype(fetch(FONT % ('EBGaramond-Italic' if italic else 'EBGaramond'), 'EBGaramond-Italic.ttf' if italic else 'EBGaramond.ttf'), size)
        font.set_variation_by_axes([600])
        # Away from the equator the map is stretched sideways, so letters are too.
        wide = 1 / math.cos(math.radians(y)); widths = [font.getlength(c) * wide + spacing for c in text]; x = (lon + 180) / 360 * W - sum(widths) / 2
        for c, w in zip(text, widths):
            tile = Image.new('L', (int(size * 1.6), int(size * 1.6))); ImageDraw.Draw(tile).text((size * .2, 0), c, fill=255, font=font)
            tile = tile.resize((int(tile.width * wide), tile.height), Image.LANCZOS)
            im.paste(Image.new('RGB', tile.size, ink), (int(x - size * .2 * wide), int((90 - y) / 180 * H - size * .7)), tile); x += w
    GOLD, INK = (226, 196, 132), (74, 42, 26)
    for t in (('PACIFIC', -136, 6, 84, 34), ('OCEAN', -136, -13, 76, 34), ('PACIFIC', 155, 15, 56, 6), ('ATLANTIC', -42, 27, 66, 14), ('OCEAN', -22, -18, 62, 14), ('INDIAN', 78, -16, 70, 24), ('OCEAN', 82, -30, 62, 24)): words(*t, GOLD, True)
    for t in (('NORTH', -104, 52, 58, 12), ('AMERICA', -100, 42, 58, 10), ('SOUTH', -58, -6, 54, 8), ('AMERICA', -58, -15, 50, 2), ('AFRICA', 20, 8, 74, 24), ('EUROPE', 22, 51, 52, 8), ('ASIA', 92, 47, 96, 70), ('AUSTRALIA', 134, -25, 54, 6), ('ANTARCTICA', 20, -78, 46, 60)): words(*t, INK)
    # Varnish yellows and darkens towards the poles, where hands turn a globe.
    a = np.asarray(im, float) * (1 - .16 * np.clip((lat - 50) / 40, 0, 1)) * (1 + .05 * cloud(9)[..., None])
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).resize((W // 2, H // 2), Image.LANCZOS)


start(); rng = np.random.default_rng(2)
file = os.path.join(CACHE, 'globe-map.png'); chart().save(file)
brass = material('brass', '#b58a46', .28, 1); wood = walnut()
paper = material('map', '#ffffff', .38, image=bpy.data.images.load(os.path.abspath(file)))

root = empty('globe'); axis = empty('globe:axis', root, (0, CENTRE, 0)); axis.rotation_euler = (0, TILT, 0)
COLS, ROWS = 32, 16; V, F, UV = [], [], []
for j in range(ROWS + 1):
    lat = math.pi * (j / ROWS - .5)
    for i in range(COLS + 1):
        lon = math.tau * (i / COLS - .5); V.append([RADIUS * v for v in (math.cos(lat) * math.sin(lon), math.sin(lat), math.cos(lat) * math.cos(lon))]); UV.append((i / COLS, j / ROWS))
for j in range(ROWS):
    for i in range(COLS):
        a = j * (COLS + 1) + i; quad = [a, a + 1, a + COLS + 2, a + COLS + 1]
        F.append(tuple(q for k, q in enumerate(quad) if not (j == 0 and k == 1) and not (j == ROWS - 1 and k == 2)))
mesh('globe:sphere', V, F, paper, axis, outward=False, uv=UV, smooth=180)

# The arc holds the ball at both poles and meets the base underneath.
R = RADIUS + .0075; first, last = math.radians(90 - 23.5 + 5), math.radians(-113.5 - 5); n = 30
path = [(R * math.cos(a), CENTRE + R * math.sin(a), 0) for a in np.linspace(first, last, n)]
parts = [sweep('arc', path, [(-.0045, -.0016), (.0045, -.0016), (.0045, .0016), (-.0045, .0016)], brass, root, up=(math.cos(first), math.sin(first), 0))]
for end in (1, -1):
    pin = lathe('pin', [(.0022, 0), (.0022, .0085), (.005, .0098), (.0048, .0145), (0, .0165)], brass, axis, segments=10)
    if end < 0: pin.data.transform(Matrix.Rotation(math.pi, 4, 'X'))
    pin.data.transform(Matrix.Translation((0, 0, end * (RADIUS - .001)))); pin.data.transform(axis.matrix_basis); pin.parent = root; parts.append(pin)
parts.append(lathe('stem', [(.0125, .0165), (.0122, .0188), (.0058, .0225), (.0066, .0258), (.0098, .0275), (.0098, .0312)], brass, root, segments=16))
base = [(.0545, 0), (.0555, .0042), (.053, .0062), (.050, .0066), (.046, .0102), (.030, .0135), (.0165, .0168), (0, .0172)]
parts.append(lathe('base', base, wood, root, segments=32, uv=grain(rng)))
join('globe:stand', *parts)
finish(os.path.join(OUT, 'globe.glb'))
