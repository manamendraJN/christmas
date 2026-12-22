"""Prepare the private photos for the site (crop only, no retouching).

Reads image.jpg and image2.jpg from the project root and writes:
  src/assets/photos/hero-wide.jpg   landscape crop for computers (16:10)
  src/assets/photos/hero-tall.jpg   full portrait for phones and tablets
  src/assets/photos/wish.jpg        4:5 crop of the second photo
  src/content/lights.json           positions of the real tree lights

Faces are never edited: the script only rotates (EXIF), crops and saves.
Usage: python -I scripts/prepare-photos.py
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "assets" / "photos"
OUT.mkdir(parents=True, exist_ok=True)

hero = ImageOps.exif_transpose(Image.open(ROOT / "image.jpg")).convert("RGB")
W, H = hero.size

# Wide crop (16:10), full width, from just above her head to her hips.
WIDE_TOP = 640
wide_h = round(W / 1.6)
wide_box = (0, WIDE_TOP, W, WIDE_TOP + wide_h)
hero.crop(wide_box).save(OUT / "hero-wide.jpg", quality=94, subsampling=0)
hero.save(OUT / "hero-tall.jpg", quality=94, subsampling=0)

second = ImageOps.exif_transpose(Image.open(ROOT / "image2.jpg")).convert("RGB")
sw, sh = second.size
crop_w = round(sh * 0.8)
left = min(max(round(sw * 0.3125), 0), sw - crop_w)
second.crop((left, 0, left + crop_w, sh)).save(OUT / "wish.jpg", quality=95, subsampling=0)

# ---- find the real lit bulbs on the tree ----
scale = 0.25
small = hero.resize((int(W * scale), int(H * scale)), Image.LANCZOS)
a = np.asarray(small).astype(np.float32) / 255.0
r, g, b = a[..., 0], a[..., 1], a[..., 2]
mx, mn = a.max(-1), a.min(-1)
sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
blur = np.asarray(small.filter(ImageFilter.GaussianBlur(6))).astype(np.float32) / 255.0
lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
blum = 0.2126 * blur[..., 0] + 0.7152 * blur[..., 1] + 0.0722 * blur[..., 2]
mask = (r > 0.80) & (r - b > 0.30) & (g > 0.25) & (sat > 0.35) & ((lum - blum) > 0.12)

h, w = mask.shape
seen = np.zeros_like(mask, dtype=bool)
spots = []
for y in range(h):
    for x in range(w):
        if mask[y, x] and not seen[y, x]:
            stack, pts = [(y, x)], []
            seen[y, x] = True
            while stack:
                cy, cx = stack.pop()
                pts.append((cy, cx))
                for ny, nx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
                    if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True
                        stack.append((ny, nx))
            if 1 <= len(pts) <= 60:
                ys = np.array([p[0] for p in pts])
                xs = np.array([p[1] for p in pts])
                spots.append((float(xs.mean()) / w, float(ys.mean()) / h, float(lum[ys, xs].max()), len(pts)))

spots = [s for s in spots if s[1] < 0.70]  # tree only, not the rope base
spots.sort(key=lambda s: -s[2])
lights = []
for s in spots:
    if all(abs(s[0] - m[0]) > 0.008 or abs(s[1] - m[1]) > 0.006 for m in lights):
        lights.append(s)

wt, wb = WIDE_TOP / H, (WIDE_TOP + wide_h) / H
data = []
for i, (x, y, peak, size) in enumerate(sorted(lights, key=lambda s: (s[1], s[0]))):
    item = {"x": round(x, 4), "y": round(y, 4), "s": round(min(1.0, 0.55 + size / 40), 2)}
    if wt < y < wb:
        item["wy"] = round((y - wt) / (wb - wt), 4)
    data.append(item)

(ROOT / "src" / "content").mkdir(parents=True, exist_ok=True)
with open(ROOT / "src" / "content" / "lights.json", "w") as f:
    json.dump({"wideAspect": round(W / wide_h, 4), "tallAspect": round(W / H, 4), "lights": data}, f, indent=1)

print(f"hero {W}x{H}; wide crop {W}x{wide_h}; wish crop {crop_w}x{sh}; lights {len(data)} "
      f"(in wide crop: {sum(1 for d in data if 'wy' in d)})")
