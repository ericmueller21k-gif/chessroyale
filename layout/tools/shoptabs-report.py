#!/usr/bin/env python3
"""python3 shoptabs-report.py <folder> [<main's folder>]: each word of watch-shoptabs' pictures under 4.5 to 1 (3 to 1 when big) against what is behind it, and on main; plus words cut, covered or on top of each other."""
import json, re, sys, glob, os
from collections import Counter
from PIL import Image
def lum(c):
    f = lambda x: x / 12.92 if x <= .03928 else ((x + .055) / 1.055) ** 2.4
    r, g, b = [f(x / 255) for x in c]; return .2126 * r + .7152 * g + .0722 * b
def ratio(a, b):
    a, b = sorted((lum(a), lum(b)), reverse=True); return (a + .05) / (b + .05)
def read(folder):
    out = {}
    for p in sorted(glob.glob(f"{folder}/tabs--*.json")):
        k = os.path.basename(p)[6:-5]; d = json.load(open(p)); z = .75 if "tablet-across" in k else 1; im = Image.open(f"{folder}/{k}.png").convert("RGB")
        for w in d["words"]:
            l, t, r, b = [round(x * z) for x in w["box"]]; l, t, r, b = max(0, l - 2), max(0, t), min(im.width, r + 2), min(im.height, b)
            if r - l < 4 or b - t < 5: continue
            m = [float(x) for x in re.findall(r"[\d.]+", w["color"])]; a = (m[3] if len(m) > 3 else 1) * w["op"]
            if len(m) < 3: continue
            # (Behind the words: the commonest color far enough from the letters' own, or from the commonest there is.)
            px = Counter(im.crop((l, t, r, b)).getdata()).most_common(); solid = [m[i] for i in range(3)]; far = [c for c, n in px if max(abs(c[i] - solid[i]) for i in range(3)) > 24]; bg = far[0] if far and a > .97 else px[0][0]
            fg = [m[i] * a + bg[i] * (1 - a) for i in range(3)]
            big = w["size"] >= 24 or (w["bold"] and w["size"] >= 18.6)
            out[(k, w["t"], w["c"])] = (round(ratio(fg, bg), 2), 3 if big else 4.5, bg, w["dis"], w["size"])
    return out
new = read(sys.argv[1]); old = read(sys.argv[2]) if len(sys.argv) > 2 else {}
seen = {}
for (k, t, c), (r, need, bg, dis, size) in new.items():
    if r >= need or dis: continue
    was = old.get((k, t, c)); seen.setdefault((t if not re.search(r"\d", t) else re.sub(r"\d+", "#", t), c), []).append((r, was and was[0], bg, size, k))
for (t, c), v in sorted(seen.items(), key=lambda x: min(y[0] for y in x[1])):
    r = min(v, key=lambda y: y[0]); worse = r[1] is not None and r[0] < r[1] - .3
    print(f"{'WORSE ' if worse else '      '}{r[0]:5} (was {r[1]}) {size if False else r[3]}px on {r[2]} {t!r} .{c} x{len(v)} {r[4]}")
for p in sorted(glob.glob(f"{sys.argv[1]}/tabs--*.json")):
    w = json.load(open(p))["watch"]; k = os.path.basename(p)[6:-5]
    for n in ("covered", "spill", "clash"):
        for x in w.get(n, []): print(k, n, json.dumps(x)[:170])
