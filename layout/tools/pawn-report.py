#!/usr/bin/env python3
"""pawn-report.py <main's folder> <branch's folder>: watch-pawn's numbers. Your pawn's drawn part (CSS px) on the branch against main (standing pictures only; a
run is caught at another step each time), his height against the other player's, his name tag over his head, the window resized against fresh, and the canvas's box."""
import glob, json, os, sys
A, B = sys.argv[1:3]
def load(d):
    out = {}
    for f in glob.glob(d + "/pawn--*.json"):
        _, size, look, part = os.path.basename(f)[:-5].split("--")
        j = json.load(open(f))
        for e in j.pop("errors"): print("ERROR", d, size, look, part, e[:160])
        for k, o in j.items():
            if k != "peak": out[size, look, k] = o
    return out
def vis(o):
    p = o.get("pic")
    if not p: return None
    r = o["ride"]
    if "you" in r:
        b = r["you"]["box"]; k = o["px"] / o["dpr"] if o["dpr"] < 2 else o["px"] / 2
        w, h = (n * k for n in p["size"]); x, y = b["fx"] - w / 2, None
        return None if not b["on"] else [round(v, 1) for v in ((p["drawn"][2] - p["drawn"][0]) * k, (p["drawn"][3] - p["drawn"][1]) * k, b["fx"], b["fy"], b["hy"])]
    x, y, w, h = r["box"]; k = w / p["size"][0]; l, t, rr, bt = p["drawn"]
    return [round(v, 1) for v in ((rr - l) * k, (bt - t) * k, x + (l + rr) / 2 * k, y + bt * k, y + t * k)]
a, b = load(A), load(B)
worst = {}
for key in sorted(b):
    o = b[key]; size, look, k = key
    v = vis(o)
    c = o["canvas"]; bx = o["box"]
    over = (round(c[4] - bx[2], 2), round(c[5] - bx[3], 2))
    if not all(-0.01 <= x < 1 for x in over) or any(s > 0 for s in o["spill"]): print("CANVAS", key, "over its box", over, "scrolls", o["spill"])
    if key in a and not k.startswith("run") and v and vis(a[key]):
        m = vis(a[key]); d = [round(y - x, 1) for x, y in zip(m, v)]
        n = max(map(abs, d)); worst.setdefault(k, []).append((n, size, look, d, m))
    you = [t for t in (o["tags"] or []) if t["kind"] == "you"]
    if o["tags"] is not None and v:
        if not you: print("NO TAG", key)
        else:
            t = you[0]; gap = round(v[4] - (t["y"] + t["h"]), 1); off = round(t["x"] + t["w"] / 2 - v[2], 1)
            if not -1 <= gap <= 14 or abs(off) > 2: print("TAG", key, "gap to the head", gap, "off the middle", off)
print("branch against main: width, height, foot x, foot y, head y")
for k, l in worst.items():
    l.sort(key=lambda t: -t[0]); print(f"  {k}: {len(l)} compared; most:", "; ".join(f"{s} {q} {d} of {m[:2]}" for n, s, q, d, m in l[:3]))
print("resized against fresh (branch)")
for (size, look, k), o in sorted(b.items()):
    if k.startswith("size"):
        wh = k.split("-")[1]; f = [x for x in b if x[0].endswith(wh) and x[1] == look and x[2] == "z1"]
        if f and vis(o) and vis(b[f[0]]): d = [round(y - x, 1) for x, y in zip(vis(b[f[0]]), vis(o))]; print("  ", size, "->", wh, look, d) if max(map(abs, d)) > 1 else None
