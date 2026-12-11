"""Draws Ghorofa's icons: a Nairobi skyline at sunset, built from the game's blocks,
with a gold piece falling into the last gap.

    python3 scripts/make-icons.py

Writes the Android icons into assets/ and, when ../jwtatris exists, the web icons too.
Everything is drawn at twice the size and scaled down, for clean edges.
"""
import os
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
WEB = os.path.join(os.path.dirname(ROOT), 'jwtatris')

N = 2048                      # working size; the outputs are scaled from this
GROUND = 790                  # where the street is, on a 1024 icon

# the game's materials (game.js MATERIALS)
STONE, MABATI, BRICK, GLASS, CONTAINER, STEEL, TIMBER, GREEN, TINT, GOLD = (
    '#c9b27c', '#4f8fc0', '#b5533c', '#3fb6a8', '#e08a2e', '#8d99a6', '#9a6b3f', '#5aa05a', '#8a63b8', '#e9c33f')
NAVY = '#14243a'


def rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def shade(c, k):
    r, g, b = rgb(c) if isinstance(c, str) else c
    f = (lambda v: v + (255 - v) * k) if k > 0 else (lambda v: v * (1 + k))
    return tuple(max(0, min(255, round(f(v)))) for v in (r, g, b))


def block(d, x, y, s, color, pattern=None):
    """One bevelled block, like the game's sprites."""
    b = max(2, round(s * 0.1))
    d.rectangle([x, y, x + s - 1, y + s - 1], fill=shade(color, 0.02))
    d.rectangle([x, y, x + s - 1, y + b - 1], fill=shade(color, 0.32))        # lit top
    d.rectangle([x, y, x + b - 1, y + s - 1], fill=shade(color, 0.2))         # lit left
    d.rectangle([x, y + s - b, x + s - 1, y + s - 1], fill=shade(color, -0.38))  # shadow bottom
    d.rectangle([x + s - b, y, x + s - 1, y + s - 1], fill=shade(color, -0.28))  # shadow right
    line = shade(color, -0.3)
    lw = max(2, round(s * 0.05))
    if pattern == 'glass':
        d.polygon([(x + b * 2, y + s * 0.62), (x + s * 0.6, y + b * 2), (x + s * 0.8, y + b * 2), (x + b * 2, y + s * 0.82)],
                  fill=shade(color, 0.42))
    elif pattern == 'mabati':
        for i in range(1, 4):
            xx = x + s * i / 4
            d.line([(xx, y + b), (xx, y + s - b)], fill=line, width=lw)
    elif pattern == 'brick':
        for i in (1, 2):
            d.line([(x + b, y + s * i / 3), (x + s - b, y + s * i / 3)], fill=line, width=lw)
        d.line([(x + s / 2, y + b), (x + s / 2, y + s / 3)], fill=line, width=lw)
        d.line([(x + s / 4, y + s / 3), (x + s / 4, y + s * 2 / 3)], fill=line, width=lw)
        d.line([(x + s * 3 / 4, y + s / 3), (x + s * 3 / 4, y + s * 2 / 3)], fill=line, width=lw)
    elif pattern == 'stone':
        d.line([(x + b, y + s / 2), (x + s - b, y + s / 2)], fill=line, width=lw)
        d.line([(x + s / 2, y + b), (x + s / 2, y + s / 2)], fill=line, width=lw)
    elif pattern == 'window':
        # a lit window, for the evening
        m = s * 0.3
        d.rectangle([x + m, y + m, x + s - m, y + s - m], fill=rgb('#ffd87a'))


def background(size):
    """Sunset over Nairobi: navy above, warm at the horizon, and a low sun."""
    img = Image.new('RGB', (size, size))
    d = ImageDraw.Draw(img)
    stops = [(0.0, '#14243a'), (0.38, '#3c2a5e'), (0.66, '#c86b5a'), (0.82, '#f2a65a'), (1.0, '#f7c27a')]
    for y in range(size):
        t = y / (size - 1)
        for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
            if t0 <= t <= t1:
                k = (t - t0) / (t1 - t0)
                a, b = rgb(c0), rgb(c1)
                d.line([(0, y), (size, y)], fill=tuple(round(a[i] + (b[i] - a[i]) * k) for i in range(3)))
                break
    s = size / 1024
    # the sun, with a soft glow
    glow = Image.new('L', (size, size), 0)
    ImageDraw.Draw(glow).ellipse([s * 300, s * 330, s * 760, s * 790], fill=150)
    glow = glow.filter(ImageFilter.GaussianBlur(s * 70))
    img = Image.composite(Image.new('RGB', (size, size), rgb('#ffe2a0')), img, glow)
    d = ImageDraw.Draw(img)
    d.ellipse([s * 400, s * 430, s * 660, s * 690], fill=rgb('#ffe9b0'))
    # a far skyline, flat and hazy
    haze = shade('#3c2a5e', -0.05)
    far = [(150, 640), (215, 590), (270, 655), (330, 600), (395, 560), (455, 630), (520, 585), (590, 615), (650, 545),
           (720, 610), (790, 575), (860, 640)]
    for i, (fx, fy) in enumerate(far):
        w = 66 if i % 3 else 54
        d.rectangle([s * fx, s * fy, s * (fx + w), s * GROUND], fill=haze)
    # the street, across the whole icon: navy, with the sun's reflection on it
    top, bot = rgb('#2b2540'), rgb(NAVY)
    for y in range(round(s * GROUND), size):
        k = (y - s * GROUND) / (size - s * GROUND)
        d.line([(0, y), (size, y)], fill=tuple(round(top[i] + (bot[i] - top[i]) * k) for i in range(3)))
    glint = Image.new('L', (size, size), 0)
    ImageDraw.Draw(glint).ellipse([s * 330, s * (GROUND + 10), s * 730, s * (GROUND + 120)], fill=90)
    glint = glint.filter(ImageFilter.GaussianBlur(s * 30))
    img = Image.composite(Image.new('RGB', (size, size), rgb('#f2a65a')), img, glint)
    d = ImageDraw.Draw(img)
    d.rectangle([0, s * GROUND, size, s * (GROUND + 4)], fill=rgb('#c5a46d'))
    return img


def skyline(size):
    """The foreground: the city in blocks, inside Android's safe zone (the middle two thirds)."""
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    s = size / 1024
    cell = round(48 * s)
    cols = 12
    x0 = round(size / 2 - cols * cell / 2)
    ground = round(GROUND * s)

    def at(c, r):  # column from the left, row counted up from the ground
        return x0 + c * cell, ground - (r + 1) * cell

    # (column, height, colour, pattern, windows lit?) — a stepped Nairobi skyline
    towers = [
        (0, 3, BRICK, 'brick'), (1, 4, STONE, 'stone'),
        (2, 6, STONE, 'stone'), (3, 6, STONE, 'stone'),          # the conference tower's shaft
        (4, 8, GLASS, 'glass'), (5, 8, GLASS, 'glass'),          # a tall glass tower
        (6, 4, CONTAINER, 'mabati'),
        (7, 10, MABATI, 'glass'), (8, 10, MABATI, 'glass'),      # the tallest, with a pointed top
        (9, 5, TINT, 'glass'),
        (10, 4, GREEN, 'mabati'), (11, 3, BRICK, 'brick'),   # a notch the falling piece fits
    ]
    for c, h, color, pat in towers:
        for r in range(h):
            x, y = at(c, r)
            lit = pat in ('stone', 'brick') and (c * 7 + r * 3) % 5 == 0
            block(d, x, y, cell, color, 'window' if lit else pat)

    # the conference tower's saucer roof and mast
    sx, sy = at(2, 6)
    rx0, rx1 = sx - cell * 0.75, sx + cell * 2.75
    d.ellipse([rx0, sy + cell * 0.25, rx1, sy + cell * 1.05], fill=shade(STONE, -0.4))
    d.ellipse([rx0, sy + cell * 0.05, rx1, sy + cell * 0.85], fill=shade(STONE, 0.12))
    d.ellipse([rx0 + cell * 0.4, sy + cell * 0.18, rx1 - cell * 0.4, sy + cell * 0.55], fill=shade(STONE, 0.34))
    mx = sx + cell - cell * 0.06
    d.rectangle([mx, sy - cell * 0.55, mx + cell * 0.12, sy + cell * 0.2], fill=shade(STONE, -0.2))

    # pointed top on the tallest tower, and a mast on the glass one
    tx, ty = at(7, 9)
    d.polygon([(tx, ty), (tx + cell * 2, ty), (tx + cell * 2, ty - cell * 0.9)], fill=shade(MABATI, 0.18))
    d.polygon([(tx, ty), (tx + cell * 2, ty - cell * 0.9), (tx + cell * 2, ty)], fill=shade(MABATI, 0.18))
    gx, gy = at(4, 7)
    d.rectangle([gx + cell * 0.94, gy - cell * 0.8, gx + cell * 1.06, gy], fill=shade(GLASS, -0.35))

    # the gold piece falling into the notch, with the game's landing guide where it will set
    piece = [(0, 0), (1, 0), (1, -1)]        # (column, row) from its top-left: an L
    lx, ly = at(10, 4)
    lw = max(3, round(cell * 0.06))
    for c, r in piece:
        x, y = lx + c * cell, ly - r * cell
        d.rectangle([x + lw * 2, y + lw * 2, x + cell - lw * 2, y + cell - lw * 2], outline=(255, 255, 255, 140), width=lw)
    px, py = at(10, 7)
    for c, r in piece:
        block(d, px + c * cell, py - r * cell, cell, GOLD)
    for i, c in enumerate((0.3, 0.7, 1.3, 1.7)):
        top = py - cell * (1.5 + (i % 2) * 0.45)
        d.line([(px + c * cell, top), (px + c * cell, top + cell * 0.85)], fill=(255, 236, 170, 150), width=max(2, round(cell * 0.07)))
    return img


def save(img, path, size, mode='RGB'):
    out = img.resize((size, size), Image.LANCZOS)
    if mode == 'RGB' and out.mode != 'RGB':
        out = out.convert('RGB')
    out.save(path, optimize=True)
    print('wrote', os.path.relpath(path, os.path.dirname(ROOT)), size)


if __name__ == '__main__':
    bg = background(N)
    fg = skyline(N)
    full = bg.convert('RGBA')
    full.alpha_composite(fg)

    A = os.path.join(ROOT, 'assets')
    save(full, os.path.join(A, 'icon.png'), 1024)                  # app icon and Play Store (scaled to 512 there)
    save(fg, os.path.join(A, 'adaptive-icon.png'), 1024, 'RGBA')   # Android adaptive foreground
    save(bg, os.path.join(A, 'adaptive-background.png'), 1024)     # Android adaptive background
    save(full, os.path.join(A, 'play-store-icon.png'), 512)        # upload this one to Play Console
    if os.path.isdir(WEB):
        W = os.path.join(WEB, 'assets')
        save(full, os.path.join(W, 'icon-512.png'), 512)
        save(full, os.path.join(W, 'icon-192.png'), 192)
        save(full, os.path.join(W, 'icon-maskable-512.png'), 512)   # content already sits in the safe zone
        save(full, os.path.join(W, 'apple-touch-icon.png'), 180)
