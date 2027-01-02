"""Puts Atelier's own pictures together for its book.

Usage: python atelier_stills.py <phone page .png or .jpg> <out folder>
The rest are the pictures in .github/media, from scripts/capture-showcase.mjs.
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw

MEDIA = Path(__file__).resolve().parents[2] / '.github/media'
PAGE, OUT = Path(sys.argv[1]), Path(sys.argv[2])
WIDTH, GAP, PAPER = 1400, 12, '#ecdfc8'


def scaled(path, width):
    picture = Image.open(path).convert('RGB')
    return picture.resize((width, round(picture.height * width / picture.width)), Image.LANCZOS)


# The desk at four times of day.
each = (WIDTH - GAP) // 2
desks = [scaled(MEDIA / f'{name}.jpg', each) for name in ('morning', 'day', 'evening', 'night')]
height = desks[0].height
sheet = Image.new('RGB', (WIDTH, height * 2 + GAP), PAPER)
for n, desk in enumerate(desks):
    sheet.paste(desk, (n % 2 * (each + GAP), n // 2 * (height + GAP)))
sheet.save(OUT / 'hours.webp', quality=84, method=6)

# Three phone screens beside each other, on the dark of the room.
margin, between, top = 90, 70, 60
each = (WIDTH - 2 * margin - 2 * between) // 3
phones = [scaled(path, each) for path in (MEDIA / 'phone.jpg', MEDIA / 'phone-names.jpg', PAGE)]
sheet = Image.new('RGB', (WIDTH, phones[0].height + 2 * top), '#2a1a12')
for n, phone in enumerate(phones):
    mask = Image.new('L', (phone.width * 4, phone.height * 4), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, mask.width - 1, mask.height - 1), 120, fill=255)
    sheet.paste(phone, (margin + n * (each + between), top), mask.resize(phone.size, Image.LANCZOS))
sheet.save(OUT / 'phone.webp', quality=84, method=6)
print(sheet.size)
