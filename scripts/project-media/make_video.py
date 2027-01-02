"""Turns recorded frames into a demo video with a camera that moves in.

Usage: python make_video.py <folder with frames/ and frames.json> <shots.json> <out> [--card]
Writes <out>.mp4, <out>.webm and <out>.webp (the still shown before it plays).
With --card it is smaller and always shows the whole window, for the card above
a book on the desk. Needs Pillow and ffmpeg. See README.md for the shots file.
"""
import json, subprocess, sys
from pathlib import Path
from PIL import Image

SRC, SHOTS, OUT = Path(sys.argv[1]), json.load(open(sys.argv[2])), sys.argv[3]
CARD = '--card' in sys.argv
W, H = (720, 576) if CARD else SHOTS['size']
FPS, FADE_S = 30, .5
times = json.load(open(SRC / 'frames.json'))['times']
if 'wait' in SHOTS:  # cuts out a stretch in which nothing happens
    left, back = (times[0] + t for t in SHOTS['wait'])
    times = [t if t <= left else max(left, t - back + left) for t in times]
end = SHOTS['seconds']
still = SHOTS['still']
# The stretches to play. A card starts at its still, because it is often only
# seen for a moment.
parts = SHOTS.get('card', [[still, end], [0, still]]) if CARD else [[0, end]]
length = sum(to - at for at, to in parts)


def camera(t):
    """Middle and width of the view, in shares of the picture."""
    if CARD:
        return .5, .5, 1
    at = SHOTS['shots'][0]['view']
    for shot in SHOTS['shots'][1:]:
        k = min(1, max(0, (t - shot['from']) / (shot['to'] - shot['from'])))
        k = k * k * k * (k * (6 * k - 15) + 10)
        at = [a + (b - a) * k for a, b in zip(at, shot['view'])]
    return at


cache = {}


def frame(t):
    i = max(j for j, at in enumerate(times) if at - times[0] <= t)
    if i not in cache:
        cache.clear()
        cache[i] = Image.open(SRC / 'frames' / f'{i:04d}.jpg').convert('RGB')
    picture = cache[i]
    x, y, w = camera(t)
    pw, ph = picture.size
    h = w * pw * H / W / ph
    # Never looks past the edge.
    x, y = min(1 - w / 2, max(w / 2, x)), min(1 - h / 2, max(h / 2, y))
    box = (max(0, (x - w / 2) * pw), max(0, (y - h / 2) * ph), min(pw, (x + w / 2) * pw), min(ph, (y + h / 2) * ph))
    return picture.resize((W, H), Image.LANCZOS, box=box)


def moment(t):
    """The frame at a time of the recording, fading over at a cut to another page."""
    for cut in SHOTS.get('fades', []):
        if cut <= t < cut + FADE_S:
            return Image.blend(frame(cut - .01), frame(t), (t - cut) / FADE_S)
    return frame(t)


def played(t):
    """The frame at a time of the finished clip, fading over between stretches."""
    last = None
    for at, to in parts:
        if t < to - at:
            break
        t -= to - at
        last = to
    shown = moment(at + t)
    if last is not None and t < FADE_S:
        shown = Image.blend(moment(last - .01), shown, t / FADE_S)
    return shown


first = played(0)
raw = f'{OUT}.raw.mkv'
pipe = subprocess.Popen(
    ['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS),
     '-i', '-', '-c:v', 'libx264rgb', '-qp', '0', '-preset', 'ultrafast', raw], stdin=subprocess.PIPE)
for n in range(int(length * FPS)):
    t = n / FPS
    shown = played(t)
    if t > length - FADE_S:  # the loop starts over without a jump
        shown = Image.blend(shown, first, (t - length + FADE_S) / FADE_S)
    pipe.stdin.write(shown.tobytes())
pipe.stdin.close()
assert pipe.wait() == 0

common = ['ffmpeg', '-v', 'error', '-y', '-i', raw, '-an', '-pix_fmt', 'yuv420p']
subprocess.check_call(common + ['-c:v', 'libx264', '-preset', 'veryslow', '-crf', '25', '-tune', 'animation',
                                '-movflags', '+faststart', f'{OUT}.mp4'])
subprocess.check_call(common + ['-c:v', 'libvpx-vp9', '-crf', '45', '-b:v', '0', '-row-mt', '1', '-cpu-used', '2', f'{OUT}.webm'])
frame(still).save(f'{OUT}.webp', quality=82, method=6)
Path(raw).unlink()
