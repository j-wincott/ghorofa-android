"""Draws the Google Play listing art into docs/store/:

    feature-graphic.png   1024 x 500, the icon's skyline widened, with the title
    screenshot-1..6.png   1080 x 1920, real app screens in a phone frame with a headline

    python3 scripts/store-art.py

The raw screens are 1080 x 2400 captures from the app (adb exec-out screencap -p),
saved as docs/store/raw/1.png … 6.png. Change the headlines in SHOTS below.
"""
import importlib.util
import os
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
spec = importlib.util.spec_from_file_location('icons', os.path.join(HERE, 'make-icons.py'))
icons = importlib.util.module_from_spec(spec)
spec.loader.exec_module(icons)
rgb, shade = icons.rgb, icons.shade

OUT = os.path.join(ROOT, 'docs', 'store')
RAW = os.path.join(OUT, 'raw')
FONT = '/System/Library/Fonts/Avenir Next.ttc'
HEAVY, BOLD, DEMI, MEDIUM = 8, 0, 2, 5
CREAM, GOLD = rgb('#f5f2eb'), rgb('#e6c98f')

# (raw screen, headline, line under it)
SHOTS = [
    ('1', 'Build Nairobi,\none floor at a time', 'Eight districts and an endless night shift'),
    ('2', 'The crane carries\nevery floor you finish', 'Watch your tower rise behind the board'),
    ('3', 'Beat the kanjo,\nor pay kitu kidogo', 'Careful: some of them are undercover'),
    ('4', 'Mabati, glass and\ncheap cement', 'Pale blocks crack and leave rubble'),
    ('5', 'Jengo limeanguka?\nTry again.', 'Then share your tower with friends'),
    ('6', 'Cheza kwa Kiswahili', 'Also in English and Français'),
]


def font(index, size):
    return ImageFont.truetype(FONT, size, index=index)


def gradient(w, h, stops):
    img = Image.new('RGB', (w, h))
    d = ImageDraw.Draw(img)
    for y in range(h):
        t = y / (h - 1)
        for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
            if t0 <= t <= t1:
                k = (t - t0) / (t1 - t0)
                a, b = rgb(c0), rgb(c1)
                d.line([(0, y), (w, y)], fill=tuple(round(a[i] + (b[i] - a[i]) * k) for i in range(3)))
                break
    return img


def glow(img, box, color, strength, blur):
    m = Image.new('L', img.size, 0)
    ImageDraw.Draw(m).ellipse(box, fill=strength)
    m = m.filter(ImageFilter.GaussianBlur(blur))
    return Image.composite(Image.new('RGB', img.size, rgb(color)), img, m)


def feature_graphic():
    """1024 x 500: title on the left, the block skyline at sunset on the right."""
    k = 2
    W, H = 1024 * k, 500 * k
    ground = round(H * 0.86)
    img = gradient(W, H, [(0.0, '#14243a'), (0.45, '#3c2a5e'), (0.75, '#c86b5a'), (1.0, '#f2a65a')])
    sx, sy, sr = W * 0.7, ground - H * 0.3, H * 0.17
    img = glow(img, [sx - sr * 3, sy - sr * 3, sx + sr * 3, sy + sr * 3], '#ffe2a0', 140, 60 * k)
    d = ImageDraw.Draw(img)
    d.ellipse([sx - sr, sy - sr, sx + sr, sy + sr], fill=rgb('#ffe9b0'))
    haze = shade('#3c2a5e', -0.05)
    x = W * 0.42
    for i in range(16):
        w = (34 + (i * 37) % 30) * k
        h = (70 + (i * 53) % 110) * k
        d.rectangle([x, ground - h, x + w, ground], fill=haze)
        x += w + 6 * k
    # the street
    d.rectangle([0, ground, W, H], fill=rgb('#2b2540'))
    d.rectangle([0, ground, W, ground + 3 * k], fill=rgb('#c5a46d'))
    # the icon's skyline, its street lined up with ours
    sky = icons.skyline(icons.N)                       # 2048 square, street at GROUND/1024
    scale = (H * 0.8) / (icons.N * (icons.GROUND - 210) / 1024)
    sky = sky.resize((round(icons.N * scale), round(icons.N * scale)), Image.LANCZOS)
    top = round(ground - icons.GROUND / 1024 * sky.height)
    left = round(W * 0.72 - sky.width / 2)
    img = img.convert('RGBA')
    img.alpha_composite(sky, (left, top))
    # a dark wash behind the title so it reads
    wash = Image.new('L', (W, H), 0)
    ImageDraw.Draw(wash).rectangle([0, 0, W * 0.5, H], fill=170)
    wash = wash.filter(ImageFilter.GaussianBlur(90 * k))
    img = Image.composite(Image.new('RGBA', (W, H), rgb('#0c1726') + (255,)), img, wash)
    d = ImageDraw.Draw(img)
    tx = 64 * k
    d.text((tx, 120 * k), 'A JWINCOTT GAME', font=font(DEMI, 20 * k), fill=GOLD)
    d.text((tx, 146 * k), 'GHOROFA', font=font(HEAVY, 92 * k), fill=CREAM)
    d.text((tx, 262 * k), 'Build Nairobi,\none floor at a time.', font=font(DEMI, 34 * k), fill=CREAM, spacing=6 * k)
    d.text((tx, 372 * k), 'Free  ·  No ads  ·  Works offline', font=font(MEDIUM, 20 * k), fill=GOLD)
    out = img.convert('RGB').resize((1024, 500), Image.LANCZOS)
    out.save(os.path.join(OUT, 'feature-graphic.png'), optimize=True)
    print('wrote docs/store/feature-graphic.png')


def phone(screen, height):
    """The screen in a slim dark phone body with rounded corners."""
    w = round(screen.width * height / screen.height)
    scr = screen.resize((w, height), Image.LANCZOS)
    bez = round(height * 0.014)
    rad = round(height * 0.05)
    body = Image.new('RGBA', (w + bez * 2, height + bez * 2), (0, 0, 0, 0))
    ImageDraw.Draw(body).rounded_rectangle([0, 0, body.width - 1, body.height - 1], radius=rad + bez, fill=rgb('#0b0f17') + (255,))
    mask = Image.new('L', scr.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, w - 1, height - 1], radius=rad, fill=255)
    body.paste(scr, (bez, bez), mask)
    # a faint rim catching the light
    ImageDraw.Draw(body).rounded_rectangle([1, 1, body.width - 2, body.height - 2], radius=rad + bez, outline=(255, 255, 255, 40), width=2)
    return body


def screenshot(raw, title, sub, n):
    W, H = 1080, 1920
    img = gradient(W, H, [(0.0, '#14243a'), (0.5, '#2a2348'), (0.8, '#7a3f5e'), (1.0, '#d9785a')])
    img = glow(img, [W * 0.1, H * 0.55, W * 0.9, H * 1.2], '#f2a65a', 90, 140)
    img = img.convert('RGBA')
    d = ImageDraw.Draw(img)
    # the headline
    hf = font(HEAVY, 76)
    y = 112
    for line in title.split('\n'):
        tw = d.textlength(line, font=hf)
        d.text(((W - tw) / 2, y), line, font=hf, fill=CREAM)
        y += 92
    sf = font(DEMI, 38)
    tw = d.textlength(sub, font=sf)
    d.text(((W - tw) / 2, y + 14), sub, font=sf, fill=GOLD)
    # the phone, with a shadow under it
    top = y + 100
    ph = phone(Image.open(raw).convert('RGB'), H - top - 40)
    shadow = Image.new('RGBA', img.size, (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle([(W - ph.width) / 2 + 10, top + 30, (W + ph.width) / 2 - 10, top + ph.height + 30], radius=60, fill=(0, 0, 0, 150))
    img.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(28)))
    img.alpha_composite(ph, ((W - ph.width) // 2, top))
    path = os.path.join(OUT, 'screenshot-%d.png' % n)
    img.convert('RGB').save(path, optimize=True)
    print('wrote', os.path.relpath(path, ROOT))


if __name__ == '__main__':
    os.makedirs(RAW, exist_ok=True)
    feature_graphic()
    for i, (name, title, sub) in enumerate(SHOTS, 1):
        raw = os.path.join(RAW, name + '.png')
        if os.path.exists(raw):
            screenshot(raw, title, sub, i)
        else:
            print('missing', os.path.relpath(raw, ROOT))
