#!/usr/bin/env python3
"""twoboards-report.py <folder>: what watch-twostand (ts--*.json) and watch-twoboards (two--*.json) found, and each figure's size in the pair's fight against the normal one's."""
import glob, json, os, sys
d = sys.argv[1]; name = lambda f: os.path.basename(f)[:-5]
for f in sorted(glob.glob(d + "/ts--*.json")):
    j = json.load(open(f)); seen = {}
    for e in j.pop("errors"): print(name(f), "ERROR", e[:200])
    for k, o in j.items():
        if "same" in o: seen.setdefault("resized " + ("same" if o["same"] else f"DIFFERS {o['live']['boxes']} fresh {o['fresh']['boxes']} {o['live']['bad']} {o['fresh']['bad']}"), []).append(k); continue
        for b in o["bad"]: seen.setdefault(b, []).append(k)
        if o["figures"]["attack"] and "says" not in k: seen.setdefault(f"figures by board during the attack: {o['figures']['shown']}", []).append(k)
    for b, ks in seen.items(): print(name(f), b, "|", ks[0], "to", ks[-1], len(ks))
def fig(fs, s): return next(([f[3] - f[1], f[4] - f[2]] for f in fs if f[0].startswith(s)), None)
for f in sorted(glob.glob(d + "/two--*.json")):
    j = json.load(open(f)); seen = {}
    for e in j.pop("errors"): print(name(f), "ERROR", e[:200])
    for k, o in j.items():
        if max(o["scroll"]) > 0 and k not in ("won", "lost"): seen.setdefault(f"page scrolls {o['scroll']}", []).append(k)
        for x in o["facts"]:
            if x[5] and not x[0].startswith(("gk-canvas", "boss-char")) and k not in ("won", "lost", "options", "resign"): seen.setdefault(f"{x[0]}: {x[5]} {x[1:5]}", []).append(k)
    for b, ks in seen.items(): print(name(f)[5:], b, "|", ", ".join(ks)[:80])
    if "--fight--" in f and os.path.exists(f.replace("--fight--", "--normal--")):
        a, n = j["start"]["facts"], json.load(open(f.replace("--fight--", "--normal--")))["normal"]["facts"]
        print(name(f)[5:], "pair against normal:", {s: (fig(a, s), fig(n, s)) for s in ("you-pawn", "gk-canvas", "gk-unit", "boss-char", "board-wrap")})
