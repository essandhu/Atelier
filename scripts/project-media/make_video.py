"""Turns recorded frames into a demo video with a camera that moves in.

Usage: python make_video.py <folder with frames/ and frames.json> <shots.json> <out>
Writes <out>.mp4, <out>.webm and <out>.webp (the still shown before it plays).
Needs Pillow and ffmpeg. See README.md for the shots file.
"""
import json, subprocess, sys
from pathlib import Path
from PIL import Image

SRC, SHOTS, OUT = Path(sys.argv[1]), json.load(open(sys.argv[2])), sys.argv[3]
W, H = SHOTS['size']
FPS, FADE_S = 30, .5
times = json.load(open(SRC / 'frames.json'))['times']
if 'wait' in SHOTS:  # cuts out a stretch in which nothing happens
    left, back = (times[0] + t for t in SHOTS['wait'])
    times = [t if t <= left else max(left, t - back + left) for t in times]
end = SHOTS['seconds']


def camera(t):
    """Middle and width of the view, in shares of the picture."""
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


first = frame(0)
raw = f'{OUT}.raw.mkv'
pipe = subprocess.Popen(
    ['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS),
     '-i', '-', '-c:v', 'libx264rgb', '-qp', '0', '-preset', 'ultrafast', raw], stdin=subprocess.PIPE)
for n in range(int(end * FPS)):
    t = n / FPS
    shown = frame(t)
    if t > end - FADE_S:  # the loop starts over without a jump
        shown = Image.blend(shown, first, (t - end + FADE_S) / FADE_S)
    pipe.stdin.write(shown.tobytes())
pipe.stdin.close()
assert pipe.wait() == 0

common = ['ffmpeg', '-v', 'error', '-y', '-i', raw, '-an', '-pix_fmt', 'yuv420p']
subprocess.check_call(common + ['-c:v', 'libx264', '-preset', 'veryslow', '-crf', '25', '-tune', 'animation',
                                '-movflags', '+faststart', f'{OUT}.mp4'])
subprocess.check_call(common + ['-c:v', 'libvpx-vp9', '-crf', '45', '-b:v', '0', '-row-mt', '1', '-cpu-used', '2', f'{OUT}.webm'])
frame(SHOTS['still']).save(f'{OUT}.webp', quality=82, method=6)
Path(raw).unlink()
