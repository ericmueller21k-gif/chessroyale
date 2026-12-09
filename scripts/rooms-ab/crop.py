"""crop.py <stills dir> <name> <out.png> <k> x0,y0,x1,y1[:label] ...  -> rows of old | new | diff, pixels enlarged k times."""
import sys
import numpy as np
from PIL import Image, ImageDraw
src, name, out, k = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
a = Image.open(f"{src}/{name}.old.png").convert("RGB"); b = Image.open(f"{src}/{name}.new.png").convert("RGB")
d = np.abs(np.asarray(a).astype(int) - np.asarray(b).astype(int)).max(axis=2)
grey = (np.asarray(a).mean(axis=2, keepdims=True) * 0.35 + 160).clip(0, 255)
hm = np.repeat(grey, 3, axis=2).astype(np.uint8); hm[d > 8] = (255, 150, 0); hm[d > 48] = (220, 0, 0); hm = Image.fromarray(hm)
rows = []
for spec in sys.argv[5:]:
    box, _, label = spec.partition(":")
    x0, y0, x1, y1 = map(int, box.split(","))
    w, h = (x1 - x0) * k, (y1 - y0) * k
    row = Image.new("RGB", (w * 3 + 16, h + 30), (34, 34, 34))
    for i, (im, t) in enumerate(((a, "old"), (b, "new"), (hm, "differ"))):
        row.paste(im.crop((x0, y0, x1, y1)).resize((w, h), Image.NEAREST), (i * (w + 8), 30))
        ImageDraw.Draw(row).text((i * (w + 8) + 4, 4), f"{t}  {label or ''} at {x0},{y0} x{k}" if i == 0 else t, fill=(238, 238, 238), font_size=20)
    rows.append(row)
sheet = Image.new("RGB", (max(r.width for r in rows), sum(r.height for r in rows) + 8 * (len(rows) - 1)), (34, 34, 34))
y = 0
for r in rows:
    sheet.paste(r, (0, y)); y += r.height + 8
sheet.save(out)
