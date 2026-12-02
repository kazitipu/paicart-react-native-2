"""App Store product-page creative assets (header / universal / search results).

    python3 branding/generate-store-headers.py <raw_dir> <out_dir> [--guides]

<raw_dir>: the 1320x2868 simulator captures used for the screenshots.
Specs (App Store Connect "Creative assets specifications"):
  header     3840x1646 (21:9)  safe 1646x661  at (1097, 493)
  universal  5244x2950 (16:9)  safe 1402x962  at (1921, 660)
  search     3840x2560 (3:2)   safe 2168x1030 at (836, 765)
PNG, no alpha. Everything essential stays inside the safe area; outside it is
background art only, because devices crop it differently. Apple's rules: one
clear idea, a short phrase at most, no logos/prices/discounts/URLs/awards.
--guides also writes *-guides.png copies with the safe area outlined.
"""
import importlib.util
import os
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("shots", os.path.join(HERE, "generate-store-screenshots.py"))
shots = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(shots)  # reuse the palette, font and phone frame

FONT, HEAVY, DEMI = shots.FONT, shots.HEAVY, shots.DEMI

ASSETS = {
    "header": ((3840, 1646), (1097, 493, 1646, 661)),
    "universal": ((5244, 2950), (1921, 660, 1402, 962)),
    "search-results": ((3840, 2560), (836, 765, 2168, 1030)),
}
PHRASE = ("Shop wholesale", "from China")


def background(w, h):
    """The screenshots' night-violet -> orange sky, stretched to any canvas,
    with a warm glow centred where the content sits."""
    img = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(img)
    for y in range(h):
        p = y / (h - 1)
        for (p0, c0), (p1, c1) in zip(shots.STOPS, shots.STOPS[1:]):
            if p0 <= p <= p1:
                d.line([(0, y), (w, y)], fill=shots.lerp(c0, c1, (p - p0) / (p1 - p0)))
                break
    glow = Image.new("L", (w, h), 0)
    ImageDraw.Draw(glow).ellipse([w * 0.2, h * 0.25, w * 0.8, h * 1.1], fill=140)
    glow = glow.filter(ImageFilter.GaussianBlur(min(w, h) // 6))
    return Image.composite(Image.new("RGB", (w, h), (255, 150, 60)), img, glow).convert("RGBA")


def phone_scaled(raw, name, height):
    ph = shots.phone(Image.open(os.path.join(raw, name)))
    return ph.resize((round(ph.width * height / ph.height), height), Image.LANCZOS)


def drop(canvas, ph, x, y, alpha=255):
    sh = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    r = ph.width // 7
    ImageDraw.Draw(sh).rounded_rectangle([x + 6, y + ph.height // 40, x + ph.width - 6, y + ph.height], radius=r, fill=(0, 0, 0, 140))
    canvas = Image.alpha_composite(canvas, sh.filter(ImageFilter.GaussianBlur(ph.width // 12)))
    if alpha < 255:
        ph = ph.copy()
        ph.putalpha(ph.getchannel("A").point(lambda a: a * alpha // 255))
    canvas.alpha_composite(ph, (round(x), round(y)))
    return canvas


def fit_font(lines, max_w, max_size):
    size = max_size
    while size > 40 and max(ImageFont.truetype(FONT, size, index=HEAVY).getlength(l) for l in lines) > max_w:
        size -= 4
    return ImageFont.truetype(FONT, size, index=HEAVY), size


def text_block(canvas, lines, cx, cy, max_w, max_size, align="mm"):
    font, size = fit_font(lines, max_w, max_size)
    d = ImageDraw.Draw(canvas)
    lh = round(size * 1.12)
    top = cy - lh * len(lines) / 2
    for i, l in enumerate(lines):
        if align == "lm":
            d.text((cx, top + lh * i + lh / 2), l, font=font, fill="white", anchor="lm")
        else:
            d.text((cx, top + lh * i + lh / 2), l, font=font, fill="white", anchor="mm")


def header(raw):
    (w, h), (sx, sy, sw, shh) = ASSETS["header"]
    c = background(w, h)
    # Background art: phones off to the sides, in the auxiliary area only.
    side = phone_scaled(raw, "03-product.png", round(h * 0.95))
    c = drop(c, side, sx - side.width - 260, h * 0.22, alpha=235)
    side2 = phone_scaled(raw, "04-ship-for-me.png", round(h * 0.95))
    c = drop(c, side2, sx + sw + 260, h * 0.22, alpha=235)
    # Focal point: the phrase, centred in the safe area.
    text_block(c, PHRASE, sx + sw / 2, sy + shh / 2, sw - 80, 260)
    return c


def universal(raw):
    (w, h), (sx, sy, sw, shh) = ASSETS["universal"]
    c = background(w, h)
    # Background art outside the safe area: smaller and fainter than the hero,
    # level with it, so the eye lands on the safe area first.
    hero = phone_scaled(raw, "01-home.png", shh - 20)
    for name, side in (("02-categories.png", -1), ("05-cost-calculator.png", 1)):
        ph = phone_scaled(raw, name, round(hero.height * 0.82))
        x = sx - 380 - ph.width if side < 0 else sx + sw + 380
        c = drop(c, ph, x, sy + (shh - ph.height) / 2 + 40, alpha=150)
    # Safe area: hero phone on the right, phrase on the left.
    hx = sx + sw - hero.width - 10
    c = drop(c, hero, hx, sy + 10)
    text_block(c, PHRASE, sx + 20, sy + shh / 2, hx - sx - 80, 150, align="lm")
    return c


def search(raw):
    (w, h), (sx, sy, sw, shh) = ASSETS["search-results"]
    c = background(w, h)
    names = ("03-product.png", "01-home.png", "04-ship-for-me.png")
    big = phone_scaled(raw, names[1], shh - 20)
    small = [phone_scaled(raw, n, round((shh - 20) * 0.88)) for n in (names[0], names[2])]
    gap = 90
    total = small[0].width + big.width + small[1].width + gap * 2
    x = sx + (sw - total) / 2
    c = drop(c, small[0], x, sy + (shh - small[0].height) / 2 + 30)
    c = drop(c, small[1], x + small[0].width + big.width + gap * 2, sy + (shh - small[1].height) / 2 + 30)
    c = drop(c, big, x + small[0].width + gap, sy + 10)
    return c


def guides(img, key):
    (_, _), (sx, sy, sw, shh) = ASSETS[key]
    g = img.copy()
    ImageDraw.Draw(g).rectangle([sx, sy, sx + sw, sy + shh], outline=(0, 255, 120), width=8)
    return g


if __name__ == "__main__":
    raw, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    for key, fn in (("header", header), ("universal", universal), ("search-results", search)):
        img = fn(raw).convert("RGB")
        (w, h), _ = ASSETS[key]
        assert img.size == (w, h)
        img.save(os.path.join(out, f"{key}-{w}x{h}.png"), optimize=True)
        if "--guides" in sys.argv:
            guides(img, key).save(os.path.join(out, f"{key}-guides.png"))
        print("wrote", key, img.size)
