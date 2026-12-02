"""Compose App Store marketing screenshots from raw simulator captures.

    python3 branding/generate-store-screenshots.py <raw_dir> <out_dir>

<raw_dir> holds 1320x2868 captures from the iPhone 6.9" simulator, named as in
SLIDES below. Each output is a 1320x2868 opaque PNG (Apple's required 6.9"
size): brand gradient, a bold headline, and the capture inside an iPhone frame
that bleeds off the bottom edge.

Needs Pillow, and macOS for the Avenir Next system font.
"""
import os
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1320, 2868
FONT = "/System/Library/Fonts/Avenir Next.ttc"
HEAVY, DEMI = 8, 2  # face indexes inside the .ttc

# Brand: Paicart orange #FF6A00 rising out of a deep night-violet sky.
STOPS = [(0.0, (18, 10, 40)), (0.45, (74, 22, 92)), (0.78, (214, 72, 38)), (1.0, (255, 120, 20))]

# (raw file, headline, subline)
SLIDES = [
    ("01-home.png", "Shop wholesale\nfrom China", "Factory prices, delivered to Bangladesh"),
    ("02-categories.png", "Every category\nin one app", "Fashion, gadgets, home, beauty and more"),
    ("03-product.png", "See every detail\nbefore you buy", "Photos, videos, variants and tier pricing"),
    ("04-ship-for-me.png", "Ship your own\nparcels from China", "Book Ship-For-Me in a few taps"),
    ("05-cost-calculator.png", "Know your shipping\ncost instantly", "By air or by sea - no booking needed"),
    ("06-track-order.png", "Track every\norder, anytime", "From China warehouse to your door"),
    ("07-login.png", "Sign in your way", "Google, Apple or phone OTP"),
]

PHONE_W = 1010          # screen width inside the frame
BEZEL = 24
SCREEN_R = 118          # screen corner radius
PHONE_TOP = 700


def lerp(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def gradient():
    img = Image.new("RGB", (W, H))
    px = ImageDraw.Draw(img)
    for yy in range(H):
        p = yy / (H - 1)
        for (p0, c0), (p1, c1) in zip(STOPS, STOPS[1:]):
            if p0 <= p <= p1:
                px.line([(0, yy), (W, yy)], fill=lerp(c0, c1, (p - p0) / (p1 - p0)))
                break
    # Soft sun glow behind the phone.
    glow = Image.new("L", (W, H), 0)
    ImageDraw.Draw(glow).ellipse([W * 0.05, H * 0.42, W * 0.95, H * 0.95], fill=150)
    glow = glow.filter(ImageFilter.GaussianBlur(220))
    return Image.composite(Image.new("RGB", (W, H), (255, 150, 60)), img, glow)


def rounded_mask(size, r):
    m = Image.new("L", size, 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, size[0] - 1, size[1] - 1], radius=r, fill=255)
    return m


def phone(shot):
    sw = PHONE_W
    sh = round(shot.height * sw / shot.width)
    screen = shot.convert("RGB").resize((sw, sh), Image.LANCZOS)
    fw, fh = sw + BEZEL * 2, sh + BEZEL * 2
    frame = Image.new("RGBA", (fw, fh), (0, 0, 0, 0))
    d = ImageDraw.Draw(frame)
    d.rounded_rectangle([0, 0, fw - 1, fh - 1], radius=SCREEN_R + BEZEL, fill=(12, 12, 16, 255))
    d.rounded_rectangle([3, 3, fw - 4, fh - 4], radius=SCREEN_R + BEZEL - 3, outline=(70, 70, 80, 255), width=3)
    frame.paste(screen, (BEZEL, BEZEL), rounded_mask((sw, sh), SCREEN_R))
    # Dynamic Island, over the status-bar gap the capture already leaves for it.
    iw, ih = round(sw * 0.29), round(sw * 0.085)
    ix, iy = BEZEL + (sw - iw) // 2, BEZEL + round(sw * 0.03)
    d.rounded_rectangle([ix, iy, ix + iw, iy + ih], radius=ih // 2, fill=(0, 0, 0, 255))
    return frame


def compose(raw_dir, name, head, sub):
    canvas = gradient().convert("RGBA")
    d = ImageDraw.Draw(canvas)
    # Largest size up to 118px that keeps >=100px of side margin on every line.
    size = 118
    while size > 70 and max(ImageFont.truetype(FONT, size, index=HEAVY).getlength(l) for l in head.split("\n")) > W - 200:
        size -= 2
    hf = ImageFont.truetype(FONT, size, index=HEAVY)
    sf = ImageFont.truetype(FONT, 50, index=DEMI)
    y = 190
    for line in head.split("\n"):
        d.text((W // 2, y), line, font=hf, fill="white", anchor="mt")
        y += round(size * 1.17)
    d.text((W // 2, y + 28), sub, font=sf, fill=(255, 214, 180), anchor="mt")

    ph = phone(Image.open(os.path.join(raw_dir, name)))
    shadow = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    x = (W - ph.width) // 2
    top = PHONE_TOP + (0 if "\n" in head else -70)
    ImageDraw.Draw(shadow).rounded_rectangle(
        [x + 10, top + 40, x + ph.width - 10, top + ph.height], radius=150, fill=(0, 0, 0, 150))
    canvas = Image.alpha_composite(canvas, shadow.filter(ImageFilter.GaussianBlur(45)))
    canvas.alpha_composite(ph, (x, top))
    return canvas.convert("RGB")


if __name__ == "__main__":
    raw, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    for name, head, sub in SLIDES:
        compose(raw, name, head, sub).save(os.path.join(out, name), optimize=True)
        print("wrote", name)
