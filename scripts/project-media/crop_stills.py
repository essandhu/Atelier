"""Cuts the recorded stills to the part that matters.

Usage: python crop_stills.py <folder with the .png files> <shots.json> <out folder>
`crops` in the shots file holds left, top, width and height, as shares.
"""
import json, sys
from pathlib import Path
from PIL import Image

src, shots, out = Path(sys.argv[1]), json.load(open(sys.argv[2])), Path(sys.argv[3])
for name, (x, y, w, h) in shots['crops'].items():
    picture = Image.open(src / f'{name}.png').convert('RGB')
    pw, ph = picture.size
    cut = picture.crop((round(x * pw), round(y * ph), round((x + w) * pw), round((y + h) * ph)))
    cut.thumbnail((1400, 1400), Image.LANCZOS)
    cut.save(out / f'{name}.webp', quality=84, method=6)
    print(name, cut.size)
