"""Generate the Paicart iOS AppIcon set from the trimmed brand mark.

Writes every size App Store Connect / Xcode expect for an iPhone + iPad app
straight into ios/Paicart/Images.xcassets/AppIcon.appiconset, plus its
Contents.json.

Rules Apple enforces on upload:
  * No transparency anywhere - the 1024px marketing icon is rejected if it has
    an alpha channel - so every file is flattened onto white and saved as RGB.
  * No pre-rounded corners; iOS applies its own squircle mask.

The mark is placed at MARK_FILL of the tile, matching the visual weight of the
Android/Play icon (see README.md) so both stores show the same logo.
"""
import json
import os
from PIL import Image

SP = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(SP, "..", "ios", "Paicart", "Images.xcassets", "AppIcon.appiconset")
MARK = Image.open(os.path.join(SP, "paicart-mark.png")).convert("RGBA")

WHITE = (255, 255, 255, 255)
MARK_FILL = 0.66
SS = 4  # supersample factor - composite big, downsample once with LANCZOS

# (idiom, point size, scale) - the full iPhone + iPad + App Store matrix.
ICONS = [
    ("iphone", "20x20", 2), ("iphone", "20x20", 3),
    ("iphone", "29x29", 2), ("iphone", "29x29", 3),
    ("iphone", "40x40", 2), ("iphone", "40x40", 3),
    ("iphone", "60x60", 2), ("iphone", "60x60", 3),
    ("ipad", "20x20", 1), ("ipad", "20x20", 2),
    ("ipad", "29x29", 1), ("ipad", "29x29", 2),
    ("ipad", "40x40", 1), ("ipad", "40x40", 2),
    ("ipad", "76x76", 1), ("ipad", "76x76", 2),
    ("ipad", "83.5x83.5", 2),
    ("ios-marketing", "1024x1024", 1),
]


def tile(px):
    n = px * SS
    img = Image.new("RGBA", (n, n), WHITE)
    m = int(n * MARK_FILL)
    r = MARK.resize((m, m), Image.LANCZOS)
    img.alpha_composite(r, ((n - m) // 2, (n - m) // 2))
    return img.resize((px, px), Image.LANCZOS).convert("RGB")


os.makedirs(OUT, exist_ok=True)
for f in os.listdir(OUT):
    if f.endswith(".png"):
        os.remove(os.path.join(OUT, f))

images, rendered = [], {}
for idiom, size, scale in ICONS:
    px = round(float(size.split("x")[0]) * scale)
    name = f"icon-{px}.png"
    if px not in rendered:
        tile(px).save(os.path.join(OUT, name), optimize=True)
        rendered[px] = name
    images.append({"idiom": idiom, "size": size, "scale": f"{scale}x", "filename": name})

with open(os.path.join(OUT, "Contents.json"), "w") as fh:
    json.dump({"images": images, "info": {"author": "xcode", "version": 1}}, fh, indent=2)
    fh.write("\n")

print(f"{len(images)} slots, {len(rendered)} files -> {os.path.relpath(OUT)}")
