"""The bookcase behind the desk: its books, and the picture of their spines.

`room.py` imports this to build the bookcase as part of the room. Run on its
own, it paints one image that holds the spine of every book:
  python scripts/blender/bookshelf.py <download-dir> public/scene/textures/spines

Both use `plan()`, so a book and its picture always match. Paint again after
changing the plan, then build and bake the room.

Distances are metres. `u` runs around a spine from left to right.
"""
import math, os, random, sys, urllib.request

FONT = 'https://raw.githubusercontent.com/google/fonts/main/ofl/ebgaramond/%s%%5Bwght%%5D.ttf'
ATLAS = (2048, 1024)
SCALE = 1040  # pixels for a metre of spine
GAP = 4
SIDE = (.235, .32)  # a cover, seen from the side
SHELVES = (.45, .9, 1.35)
BOARD = .024
SIDE_WALL, MIDDLE = .032, .026

# Colours of the project books on the desk, aged and muted, with calf and vellum.
CLOTH = {'forest': '#27453a', 'navy': '#22324a', 'plum': '#43305a', 'rust': '#7c3a20', 'ink': '#23252b', 'sage': '#66735c', 'ochre': '#9a7434', 'slate': '#47525c', 'wine': '#5b2026', 'sand': '#a58c63'}
CALF = {'tan': '#8c5a32', 'brown': '#57341f', 'dark': '#37231a', 'oxblood': '#571f1b', 'green': '#2b3f30', 'blue': '#26344a'}
PAPER = {'vellum': '#cdb991', 'grey': '#a39c8c'}
LABELS = ('#6a1d18', '#1f2f28', '#231d1b', '#22304a')

SINGLES = [line.split('/') for line in (
    'Walden/Thoreau', 'Moby-Dick/Melville', 'Middlemarch/Eliot', 'Persuasion/Austen', 'Meditations/Aurelius', 'The Odyssey/Homer', 'The Iliad/Homer', 'Candide/Voltaire',
    'Frankenstein/Shelley', 'Dracula/Stoker', 'Utopia/More', 'Ethics/Spinoza', 'Essays/Montaigne', 'Confessions/Augustine', 'On Liberty/Mill', 'Leviathan/Hobbes', 'The Republic/Plato',
    'Metamorphoses/Ovid', 'The Aeneid/Virgil', 'Inferno/Dante', 'Faust/Goethe', 'Micrographia/Hooke', 'Opticks/Newton', 'The Elements/Euclid', 'Almagest/Ptolemy', 'Origin of Species/Darwin',
    'Cosmos/Humboldt', 'De Architectura/Vitruvius', 'Architecture/Palladio', 'Laws of Thought/Boole', 'Analytical Engine/Lovelace', 'Treatise on Light/Huygens', 'Starry Messenger/Galileo',
    'Treasure Island/Stevenson', 'Jane Eyre/Brontë', 'Great Expectations/Dickens', 'Bleak House/Dickens', 'Leaves of Grass/Whitman', 'Poems/Dickinson', 'Poems/Keats', 'Songs of Innocence/Blake',
    'North and South/Gaskell', 'Vanity Fair/Thackeray', 'Anna Karenina/Tolstoy', 'The Idiot/Dostoevsky', 'Don Quixote/Cervantes', 'Gulliver’s Travels/Swift', 'Robinson Crusoe/Defoe',
    'Emma/Austen', 'Fathers and Sons/Turgenev', 'Kidnapped/Stevenson', 'Tales/Poe', 'Villette/Brontë', 'The Prince/Machiavelli')]
ROMAN = 'I II III IV V VI VII VIII'.split()

# Each half of each shelf, left to right. `*` takes up what room is left.
#   set <binding> <colour> <label> <volumes> <height> <width> <title> | <author>
#   some <count> | lean <count> | stack <count> [thing on top] | thing <name> | *
SHELF_PLAN = [
    [['some 2', 'set calf tan 0 5 .262 .043 Decline and Fall|Gibbon', 'some 1', 'lean 1', '*', 'stack 3 vase'],
     ['set cloth forest 0 4 .236 .036 Plutarch’s Lives|Plutarch', 'some 5', 'lean 2', '*', 'some 3']],
    [['some 2', 'lean 1', '*', 'stack 4', 'some 2', 'set cloth navy 0 3 .245 .04 Poetical Works|Milton'],
     ['some 4', 'set calf oxblood 2 5 .272 .046 Works|Shakespeare', '*', 'thing ball', 'some 3']],
    [['some 4', 'set calf green 0 4 .25 .04 Histories|Herodotus', '*', 'thing jar', 'some 3'],
     ['set calf brown 0 5 .282 .05 Encyclopaedia|', 'some 2', 'lean 1', '*', 'stack 3']],
]
THING_WIDTH = {'vase': .0, 'ball': .1, 'jar': .15}


class Book:
    """`x` is the middle and `y` the bottom; `z` is how far the spine is set back.
    For a leaning book, `x` is the edge that it stands on."""
    def __init__(b, **kw): b.lean = 0; b.flat = False; b.turn = 0; b.__dict__.update(kw)
    @property
    def round(b): return b.w * (.30 if b.binding == 'calf' else .2 if b.binding == 'cloth' else .07)
    @property
    def reach(b): return b.w * (1.16 if b.binding == 'calf' else 1.08 if b.binding == 'cloth' else 1.02) + .008


def plan(size=(1.6, 1.8, .3)):
    """Every book and every other thing on the shelves. Always the same."""
    r = random.Random(11); titles = SINGLES[:]; r.shuffle(titles); last = ['']
    bay = (size[0] - 2 * SIDE_WALL - MIDDLE) / 2
    def single(flat=False):
        kind = r.choices(('calf', 'cloth', 'paper'), (5, 6, 2))[0]; shades = {'calf': CALF, 'cloth': CLOTH, 'paper': PAPER}[kind]
        colour = r.choice([c for c in shades if c != last[0]]); last[0] = colour
        h = r.uniform(.195, .3) if not flat else r.uniform(.215, .27); title, author = titles.pop()
        return Book(binding=kind, colour=shades[colour], label=r.choice(LABELS), title=title, author=author, volume='', w=r.uniform(.026, .05) * (.8 + h), h=h, d=min(.225, h * r.uniform(.66, .74)),
                    z=r.uniform(0, .007), seed=r.randrange(9999), bands=r.choice((4, 5, 5)), style=r.randrange(4))
    books, things, room = [], [], []
    for shelf, bays in enumerate(SHELF_PLAN):
        for side, tokens in enumerate(bays):
            items = []  # (width, place at x)
            for token in tokens:
                kind, *rest = token.split(' ')
                if kind == '*': items.append((None, None))
                elif kind == 'set':
                    binding, colour, label, count, h, w = rest[:6]; title, author = ' '.join(rest[6:]).split('|'); seed = r.randrange(9999); style = r.randrange(4)
                    for v in range(int(count)):
                        b = Book(binding=binding, colour={'calf': CALF, 'cloth': CLOTH}[binding][colour], label=LABELS[int(label)], title=title, author=author, volume=ROMAN[v], w=float(w) * r.uniform(.94, 1.06), h=float(h),
                                 d=float(h) * .7, z=.002 + r.uniform(0, .002), seed=seed + v, bands=5, style=style)
                        items.append((b.w, [b]))
                elif kind == 'some': items += [(b.w, [b]) for b in (single() for _ in range(int(rest[0])))]
                elif kind == 'lean':
                    # Every one leans on the book to its left, and stands on its own left edge.
                    lean = math.radians(r.uniform(9, 13)); rest_on = items[-1][1][0].h; group = [single() for _ in range(int(rest[0]))]; foot = 0
                    for b in group:
                        if not foot: foot = min(b.h * math.sin(lean), rest_on * math.tan(lean)) + .0005
                        b.lean = lean; b.foot = foot; foot += b.w / math.cos(lean) + .0005
                    items.append((foot, group))
                elif kind == 'stack':
                    pile = sorted((single(True) for _ in range(int(rest[0]))), key=lambda b: -b.h)
                    for b in pile: b.flat = True; b.turn = math.radians(r.uniform(-3, 3)); b.z = r.uniform(0, .012)
                    items.append((max(b.h for b in pile) + .012, pile + rest[1:]))
                elif kind == 'thing': items.append((THING_WIDTH[rest[0]], rest))
            floor = SHELVES[shelf] + BOARD / 2; left = SIDE_WALL + side * (bay + MIDDLE) + .002; slack = .0008
            used = sum((w or 0) + slack for w, _ in items); spare = bay - .004 - used
            room.append((shelf, side, round(spare, 3)))
            x = left
            for w, what in items:
                if w is None: x += spare; continue
                y = floor
                for one in what:
                    if isinstance(one, str): things.append((one, x + w / 2, y)); continue
                    one.y = y; one.x = x + w / 2; one.shelf = shelf
                    if one.flat: y += one.w + .0005
                    if one.lean: one.x = x + one.foot
                    books.append(one)
                x += w + slack
    if min(spare for *_, spare in room) < .01: raise SystemExit(f'too full (shelf, side, metres left): {room}')
    return books, things


def tiles(books):
    """Where each picture is in the atlas: (left, top, width, height) in pixels."""
    row = ATLAS[1] // 3; spots = {}; x, y = GAP, 0
    def take(w, h):
        nonlocal x, y
        if x + w + GAP > ATLAS[0]: x, y = GAP, y + row
        if y + row > ATLAS[1]: raise SystemExit('the spines do not fit in the picture')
        spot = (x, y + GAP // 2, w, h); x += w + GAP; return spot
    for name in ('cloth', 'leather', 'marbled'): spots[name] = take(round(SIDE[0] * SCALE), round(SIDE[1] * SCALE))
    spots['pages'] = take(64, round(SIDE[0] * SCALE))
    for i, b in enumerate(books): spots[i] = take(round(b.reach * SCALE), round(b.h * SCALE))
    return spots


# --- modelling ----------------------------------------------------------------
ARC = 6


def shape(b, i, spots):
    """One book as faces: (corners, uv of each corner, colour). Its bottom and its
    fore-edge face the wood, so they are left out."""
    to_linear = lambda h: tuple((int(h[k:k + 2], 16) / 255) ** 2.2 for k in (1, 3, 5)); white = (1, 1, 1)
    def uv(name, s, t):  # s from the left and t from the top, both 0 to 1
        x, y, w, h = spots[name]; return ((x + .5 + s * (w - 1)) / ATLAS[0], 1 - (y + .5 + t * (h - 1)) / ATLAS[1])
    w, h, d, deep, joint = b.w, b.h, b.d, b.round, .004; faces = []
    def face(points, uvs, colour, out):
        a, c, e = points[0], points[1], points[2]; p = [c[k] - a[k] for k in range(3)]; q = [e[k] - c[k] for k in range(3)]
        n = (p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0])
        if sum(k * m for k, m in zip(n, out)) < 0: points, uvs = points[::-1], uvs[::-1]
        faces.append((points, uvs, colour))
    def outline(inset):
        hw = w / 2 - inset; arc = [(hw * math.sin(t) , -inset - deep * math.sin(t) ** 2) for t in [math.radians(-90 + 180 * k / ARC) for k in range(ARC + 1)]]
        return [(-hw, -deep - joint)] + arc + [(hw, -deep - joint)]
    ring = outline(0); run = [0]
    for p, q in zip(ring, ring[1:]): run.append(run[-1] + math.dist(p, q))
    for (x0, z0), (x1, z1), s0, s1 in zip(ring, ring[1:], run, run[1:]):
        face([(x0, 0, z0), (x1, 0, z1), (x1, h, z1), (x0, h, z0)], [uv(i, s0 / run[-1], 1), uv(i, s1 / run[-1], 1), uv(i, s1 / run[-1], 0), uv(i, s0 / run[-1], 0)], white, ((x0 + x1) / 2, 0, .3 * w))
    skin = 'leather' if b.binding == 'calf' else 'cloth'; half = b.binding == 'calf' and b.style in (1, 3) and not b.volume
    tint = to_linear(b.colour); cover, colour = ('marbled', white) if half else (skin, tint)
    for s in (-1, 1): face([(s * w / 2, 0, -deep - joint), (s * w / 2, 0, -d), (s * w / 2, h, -d), (s * w / 2, h, -deep - joint)], [uv(cover, 0, 1), uv(cover, 1, 1), uv(cover, 1, 0), uv(cover, 0, 0)], colour, (s, 0, 0))
    # The edge of the binding around the top, and the pages a little below it.
    edge = .0024; outer = [(-w / 2, -d)] + ring + [(w / 2, -d)]; inner = outline(edge); inner = [(inner[0][0], -d)] + inner + [(inner[-1][0], -d)]
    for k in range(len(outer) - 1):
        face([(outer[k][0], h, outer[k][1]), (outer[k + 1][0], h, outer[k + 1][1]), (inner[k + 1][0], h, inner[k + 1][1]), (inner[k][0], h, inner[k][1])], [uv(skin, .3, .3), uv(skin, .32, .3), uv(skin, .32, .31), uv(skin, .3, .31)], tint, (0, 1, 0))
    face([(x, h - .003, z) for x, z in inner[1:-1]] + [(inner[-1][0], h - .003, -d + .004), (inner[0][0], h - .003, -d + .004)],
         [uv('pages', .5 + x / .09, min(1, -z / SIDE[0])) for x, z in inner[1:-1]] + [uv('pages', .5 + inner[-1][0] / .09, d / SIDE[0]), uv('pages', .5 + inner[0][0] / .09, d / SIDE[0])], white, (0, 1, 0))
    return faces


def placed(b, point):
    """A corner of a book, moved to where the book stands on the shelves."""
    x, y, z = point
    if b.flat:
        x, y = -y + b.h / 2, x + b.w / 2; c, s, m = math.cos(b.turn), math.sin(b.turn), -b.d / 2
        x, z = x * c + (z - m) * s, m - x * s + (z - m) * c
    elif b.lean:
        x += b.w / 2; x, y = x * math.cos(b.lean) - y * math.sin(b.lean), x * math.sin(b.lean) + y * math.cos(b.lean)
    return b.x + x, b.y + y, z - b.z


def books_mesh(size):
    """All books in one: (vertices, faces, uv per corner, colour per corner).
    The origin is the bottom left corner of the bookcase, at its front."""
    books, _ = plan(size); spots = tiles(books); V, F, U, K = [], [], [], []
    for i, b in enumerate(books):
        for points, uvs, colour in shape(b, i, spots):
            at = len(V); V += [placed(b, p) for p in points]; F.append(tuple(range(at, at + len(points)))); U += uvs; K += [(*colour, 1)] * len(points)
    return V, F, U, K


# --- painting -----------------------------------------------------------------
def paint(cache, out):
    import numpy as np
    from PIL import Image, ImageDraw, ImageFilter, ImageFont
    K = 3  # painted larger, then made smaller
    rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255
    os.makedirs(cache, exist_ok=True); os.makedirs(out, exist_ok=True)
    def fonts(name):
        file = os.path.join(cache, name + '.ttf')
        if not os.path.exists(file): urllib.request.urlretrieve(FONT % name, file)
        return file
    upright = fonts('EBGaramond')
    def font(size, weight=650): f = ImageFont.truetype(upright, max(6, int(size))); f.set_variation_by_axes([weight]); return f
    def noise(rng, h, w, blur):
        a = Image.fromarray((rng.random((max(2, int(h / blur) + 2), max(2, int(w / blur) + 2))) * 255).astype('uint8')).resize((w, h), Image.BICUBIC)
        return np.asarray(a, float) / 255 - .5

    W, H = ATLAS; colour = np.zeros((H, W, 3)) + .2; height = np.zeros((H, W)); rough = np.ones((H, W)) * .8; metal = np.zeros((H, W))

    def put(spot, c, h, r, m):
        x, y, w, t = spot
        small = lambda a: np.stack([np.asarray(Image.fromarray(a[..., i].astype('float32'), 'F').resize((w, t), Image.LANCZOS)) for i in range(a.shape[2])], 2) if a.ndim == 3 else np.asarray(Image.fromarray(a.astype('float32'), 'F').resize((w, t), Image.LANCZOS))
        g = GAP // 2
        for whole, part in ((colour, c), (height, h), (rough, r), (metal, m)):
            q = small(part); pad = [(g, g), (g, g)] + [(0, 0)] * (q.ndim - 2); whole[y - g:y + t + g, x - g:x + w + g] = np.pad(q, pad, 'edge')[:H - y + g]

    def surface(kind, rng, h, w):
        """Relief, roughness and shade of a bare binding."""
        big, fine = noise(rng, h, w, 150), noise(rng, h, w, 5)
        if kind == 'cloth':
            yy, xx = np.mgrid[0:h, 0:w]; weave = np.sin(xx * 2.1 / K * 1.5) * np.sin(yy * 2.1 / K * 1.5)
            return .00010 * weave + .00008 * fine, .88 + .1 * fine, 1 + .16 * big + .10 * weave + .12 * fine
        if kind == 'leather':
            grain = np.abs(noise(rng, h, w, 9)) + np.abs(noise(rng, h, w, 17))
            return -.00042 * np.clip(.2 - grain, 0, 1), .5 + .5 * np.clip(.16 - grain, 0, 1) + .22 * big, 1 + .34 * big - .9 * np.clip(.13 - grain, 0, 1) + .05 * fine
        return .00003 * fine, .84 + .1 * big, 1 + .12 * big + .05 * fine

    books, _ = plan(); spots = tiles(books)
    # Covers from the side. Cloth and leather are white here and take the colour of their book.
    for name in ('cloth', 'leather', 'marbled'):
        w, h = spots[name][2] * K, spots[name][3] * K; rng = np.random.default_rng(len(name)); relief, rg, shade = surface('leather' if name == 'leather' else 'cloth' if name == 'cloth' else 'paper', rng, h, w)
        c = np.ones((h, w, 3)) * .93
        if name == 'marbled':
            yy, xx = np.mgrid[0:h, 0:w]; f = xx / 15 + 2.2 * noise(rng, h, w, 64) * 4 + 1.1 * np.sin(yy / 12 + 9 * noise(rng, h, w, 48)); band = (f % 4).astype(int)
            c = np.array([rgb('#6a2a20'), rgb('#c2a878'), rgb('#2f4150'), rgb('#8a6a3c')])[band] * .9
        edge = np.minimum.reduce([*np.mgrid[0:h, 0:w], h - 1 - np.mgrid[0:h, 0:w][0], w - 1 - np.mgrid[0:h, 0:w][1]]) / K; rub = np.clip(1 - edge / 4, 0, 1) * (.5 + noise(rng, h, w, 20))
        c = c * shade[..., None] * (1 - .25 * np.clip(rub, 0, 1)[..., None]); put(spots[name], np.clip(c, 0, 1), relief, rg, np.zeros((h, w)))
    w, h = spots['pages'][2] * K, spots['pages'][3] * K; rng = np.random.default_rng(3); sheets = np.repeat(rng.random((1, w // 2 + 1)), 2, 1)[:, :w]
    put(spots['pages'], np.clip(rgb('#b59f78') * (.78 + .3 * sheets + .1 * noise(rng, h, w, 60))[..., None], 0, 1), .0002 * np.repeat(sheets, h, 0), np.ones((h, w)) * .95, np.zeros((h, w)))

    for i, b in enumerate(books):
        spot = spots[i]; w, h = spot[2] * K, spot[3] * K; px = SCALE * K; rng = np.random.default_rng(b.seed)
        calf = b.binding == 'calf'; relief, rg, shade = surface({'calf': 'leather', 'cloth': 'cloth', 'paper': 'paper'}[b.binding], rng, h, w)
        base = rgb(b.colour) * (1 + .05 * (rng.random(3) - .5)); c = np.ones((h, w, 3)) * base * shade[..., None]
        yy = (np.arange(h)[:, None] + .5) / px; xx = (np.arange(w)[None] + .5) / px; wide = w / px
        joint = .004  # the cover starts here, past a groove
        relief = relief - .0011 * (np.exp(-((xx - joint) / .0012) ** 2) + np.exp(-((wide - xx - joint) / .0012) ** 2))
        if calf:
            at = [b.h * (.04 + .92 * (k + 1) / (b.bands + 1)) for k in range(b.bands)]; bumps = sum(np.exp(-(np.abs(yy - a) / .0024) ** 3) for a in at)
            relief = relief + .0021 * bumps; rubbed = np.clip(bumps - .55, 0, 1) * (.75 + 1.6 * noise(rng, h, w, 40)); c = c * (1 + .75 * np.clip(rubbed, 0, 1))[..., None]; c = c * (1 - .3 * sum(np.exp(-((np.abs(yy - a) - .0042) / .0012) ** 2) for a in at))[..., None]
        else: at = []

        # Labels first, then everything printed, drawn as one stencil.
        light = base.mean() > .5; stencil = Image.new('L', (w, h)); d = ImageDraw.Draw(stencil); line = max(1, round(.0006 * px)); inset = (joint + .0025) * px
        rule = lambda y, t=1: d.line([(inset, y * px), (w - inset, y * px)], fill=255, width=max(1, round(line * t)))
        def words(text, box, upright_text, size):
            x0, y0, x1, y1 = box; room = (x1 - x0, y1 - y0) if upright_text else (y1 - y0, x1 - x0)
            f = font(size); lw, lh = f.getlength(text), size
            fit = min(1, room[0] / max(lw, 1), room[1] / (lh * 1.0)); f = font(size * fit)
            t = Image.new('L', (int(f.getlength(text)) + 4, int(size * fit * 1.5) + 2)); ImageDraw.Draw(t).text((2, t.height / 2), text, fill=255, font=f, anchor='lm')
            if not upright_text: t = t.rotate(-90, expand=True)
            stencil.paste(255, (int((x0 + x1 - t.width) / 2), int((y0 + y1 - t.height) / 2)), t)
        patches = []
        def patch(y0, y1, shade_of, x=.0):
            patches.append((y0, y1)); a, e = int(y0 * px), int(y1 * px); m = np.clip((.5 + .0 * xx), 0, 1); s = slice(int(inset - .001 * px), int(w - inset + .001 * px))
            c[a:e, s] = rgb(shade_of) * np.clip(shade[a:e, s] * .5 + .5, .6, 1.3)[..., None]; relief[a:e, s] += .0003
        big = b.w > .034; title = b.title.upper(); author = b.author.upper()
        if calf:
            gaps = list(zip([.006] + [a + .0045 for a in at], [a - .0045 for a in at] + [b.h - .006])); t0, t1 = gaps[1]
            patch(t0, t1, b.label); box = lambda p, q, e=.0035: (inset, (p + e) * px, w - inset, (q - e) * px)
            lines = title.split(' ') if len(title) > (9 if big else 7) else [title]; step = (t1 - t0 - .006) / len(lines)
            for k, t in enumerate(lines): words(t, (inset + 2, (t0 + .003 + k * step) * px, w - inset - 2, (t0 + .003 + (k + 1) * step) * px), True, .0105 * px)
            a0, a1 = gaps[2] if not b.volume else gaps[3]
            if b.volume:
                patch(*gaps[3], b.label); words(b.volume, box(*gaps[3]), True, .013 * px); a0, a1 = gaps[2]
            if author: words(author, box(a0, a1), True, .0085 * px)
            for a in at: rule(a - .0044); rule(a + .0044)
            rule(.005, 2); rule(b.h - .005, 2); rule(.0075); rule(b.h - .0075)
            for k, (p, q) in enumerate(gaps):  # a small flower in every empty panel
                if k in ((0, 1, 2, 3) if b.volume else (0, 1, 2)) and not (k == 0) or b.style == 3: continue
                mx, my, s = w / 2, (p + q) / 2 * px, min((q - p) * .28, b.w * .2) * px
                for n in range(8 if b.style else 4):
                    a = n * math.tau / (8 if b.style else 4); d.line([(mx, my), (mx + s * math.cos(a), my + s * math.sin(a))], fill=255, width=line); d.ellipse([mx + s * math.cos(a) - line, my + s * math.sin(a) - line, mx + s * math.cos(a) + line, my + s * math.sin(a) + line], fill=255)
                d.ellipse([mx - 2 * line, my - 2 * line, mx + 2 * line, my + 2 * line], fill=255)
        elif b.binding == 'cloth':
            if b.style == 0: patch(b.h * .12, b.h * .36 if big else b.h * .62, b.label)
            if b.style in (1, 2): rule(.012, 2); rule(.0155); rule(b.h - .012, 2); rule(b.h - .0155)
            if b.style == 3: [rule(y, 1.6) for y in (b.h * .07, b.h * .07 + .004, b.h * .92, b.h * .92 + .004)]
            if big and len(title) <= 24:
                lines = title.split(' '); top = b.h * .13; step = min(.021, b.h * .21 / len(lines))
                for k, t in enumerate(lines): words(t, (inset + 2, (top + k * step) * px, w - inset - 2, (top + (k + 1) * step) * px), True, .0125 * px)
                if author: words(author, (inset + 2, b.h * .8 * px, w - inset - 2, b.h * .86 * px), True, .0085 * px)
                if b.volume: words(b.volume, (inset, b.h * .46 * px, w - inset, b.h * .54 * px), True, .015 * px)
            else:
                words(title, (inset, b.h * .13 * px, w - inset, b.h * .6 * px), False, .0155 * px); words(author, (inset, b.h * .66 * px, w - inset, b.h * .9 * px), False, .0095 * px)
        else:
            patch(b.h * .1, b.h * .38, '#e6dabd'); rule(b.h * .11); rule(b.h * .37)
            words(title, (inset + 1, b.h * .12 * px, w - inset - 1, b.h * .36 * px), False, .0135 * px)
        s = np.asarray(stencil, float) / 255; gold = b.binding != 'paper' and not light; worn = np.clip(1.15 + 1.5 * noise(rng, h, w, 14) + .9 * noise(rng, h, w, 70), .25, 1); s = s * (worn if gold else 1)
        ink = rgb('#c79a4b') if gold else rgb('#2b211a'); c = c * (1 - s[..., None]) + ink * s[..., None]; relief = relief - .0001 * s
        m = s * (.9 if gold else 0); rg = rg * (1 - s) + .36 * s if gold else rg

        # Years of handling: pale at the ends and along the joints, dust on top.
        ends = np.minimum(yy, b.h - yy); frayed = np.clip(1 - ends / .006, 0, 1) * np.clip(.6 + 1.6 * noise(rng, h, w, 16), 0, 1); hinge = np.clip(1 - np.abs(np.minimum(xx, wide - xx) - joint - .0015) / .0012, 0, 1) * np.clip(.3 + 1.5 * noise(rng, h, w, 30), 0, 1)
        pale = np.clip(base * 1.35 + .12, 0, 1); wear = np.clip(.55 * frayed + .4 * hinge, 0, 1)[..., None] * (.9 if b.binding != 'paper' else .25); c = c * (1 - wear) + pale * wear
        c = c * (1 - .35 * np.clip(1 - ends / .0025, 0, 1))[..., None]
        put(spot, np.clip(c, 0, 1), relief, np.clip(rg, .25, 1), m)

    gx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * SCALE / 2; gy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * SCALE / 2
    n = np.dstack([-gx, gy, np.ones_like(gx)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    save = lambda name, a, q: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('uint8')).save(os.path.join(out, name + '.webp'), quality=q, method=6)
    save('albedo', colour, 86); save('normal', n * .5 + .5, 88); save('arm', np.dstack([np.ones_like(rough), rough, metal]), 84)
    print(len(books), 'books', {f: os.path.getsize(os.path.join(out, f)) for f in sorted(os.listdir(out))})


if __name__ == '__main__': paint(*sys.argv[1:3])
