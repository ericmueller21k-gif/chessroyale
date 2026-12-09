"""contact.py <stills dir> <out.png> <scale-divisor> name ... -> the 'differ' panels of several pairs in one picture (marks kept visible when shrunk)."""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
src, out, k = sys.argv[1], sys.argv[2], int(sys.argv[3])
cells = []
for name in sys.argv[4:]:
    try:
        a = Image.open(f"{src}/{name}.old.png").convert("RGB"); b = Image.open(f"{src}/{name}.new.png").convert("RGB")
    except FileNotFoundError:
        continue
    if a.size != b.size: continue
    A = np.asarray(a).astype(int); d = np.abs(A - np.asarray(b).astype(int)).max(axis=2)
    w, h = a.size
    base = a.convert("L").resize((w // k, h // k), Image.LANCZOS)
    g = (np.asarray(base).astype(float) * 0.45 + 135).clip(0, 255).astype(np.uint8)
    img = np.stack([g, g, g], axis=2)
    def pooled(mask):
        m = Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).resize((w // k, h // k), Image.BOX)
        return np.asarray(m)
    lo, hi = pooled(d > 8), pooled(d > 48)
    img[lo > 90] = (255, 150, 0); img[hi > 90] = (220, 0, 0)
    cell = Image.new("RGB", (w // k, h // k + 22), (34, 34, 34))
    cell.paste(Image.fromarray(img), (0, 22))
    ImageDraw.Draw(cell).text((3, 3), f"{name} {(d > 8).mean() * 100:.1f}% / {(d > 48).mean() * 100:.2f}%", fill=(238, 238, 238), font_size=14)
    cells.append(cell)
W = sum(c.width + 6 for c in cells); H = max(c.height for c in cells)
sheet = Image.new("RGB", (W, H), (34, 34, 34)); x = 0
for c in cells:
    sheet.paste(c, (x, 0)); x += c.width + 6
sheet.save(out)
