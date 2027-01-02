"""Makes the video that is played in Notch's recording.

It shows this site's desk at four times of day, 24 seconds each, with a slow
camera. Usage: python notch_video.py <out.webm>
"""

import subprocess
import sys
from pathlib import Path

from PIL import Image

MEDIA = Path(__file__).resolve().parents[2] / ".github/media"
WIDTH, HEIGHT, FPS = 1280, 720, 24
PART, FADE = 24, 1.2  # seconds

# Center x, center y and width of the view, in shares of the picture.
VIEWS = [(0.5, 0.5, 1), (0.42, 0.55, 0.72), (0.62, 0.5, 0.72), (0.45, 0.6, 0.6), (0.6, 0.5, 0.95)]


def draw(pictures, part, seconds):
    share = seconds / PART
    share = share * share * (3 - 2 * share)
    x, y, width = (a + (b - a) * share for a, b in zip(VIEWS[part], VIEWS[part + 1]))
    picture = pictures[part]
    w = width * picture.width
    h = w * HEIGHT / WIDTH
    left = min(picture.width - w, max(0, x * picture.width - w / 2))
    top = min(picture.height - h, max(0, y * picture.height - h / 2))
    box = (left, top, left + w, top + h)
    return picture.resize((WIDTH, HEIGHT), Image.BILINEAR, box=box)


def main(out):
    pictures = [
        Image.open(MEDIA / f"{name}.jpg").convert("RGB")
        for name in ("morning", "day", "evening", "night")
    ]
    command = (
        f"ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s {WIDTH}x{HEIGHT} -r {FPS} -i - "
        "-c:v libvpx-vp9 -deadline realtime -cpu-used 8 -row-mt 1 -b:v 2500k "
        f"-g {FPS} -pix_fmt yuv420p"
    )
    with subprocess.Popen([*command.split(), out], stdin=subprocess.PIPE) as encoder:
        for frame in range(len(pictures) * PART * FPS):
            part, seconds = divmod(frame / FPS, PART)
            part = int(part)
            image = draw(pictures, part, seconds)
            left = PART - seconds
            if left < FADE and part + 1 < len(pictures):
                image = Image.blend(image, draw(pictures, part + 1, 0), 1 - left / FADE)
            encoder.stdin.write(image.tobytes())
        encoder.stdin.close()
    if encoder.returncode:
        sys.exit("ffmpeg failed")


if __name__ == "__main__":
    main(sys.argv[1])
