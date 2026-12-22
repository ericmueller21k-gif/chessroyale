#!/usr/bin/env python3
"""champshop-report.py <folder>: what watch-champshop found, only what's off: words cut, a part past the window or under another, a page that scrolls
sideways, a champion past his stage in the Last Stand, and the four top tabs at each width."""
import glob, json, os, sys
D = sys.argv[1]
for f in sorted(glob.glob(D + "/*shop--*.json")):
    s = os.path.basename(f)[:-5]; j = json.load(open(f))
    for k, o in j.items():
        if k.startswith("stand-"):
            p = {a: b for a, b in o["past"].items() if b > 0}
            if p: print(s, k, "past his stage", p)
            continue
        if o["scroll"][0] > 0: print(s, k, "scrolls sideways", o["scroll"])
        # (Behind an open window everything is under it; the figure's own canvas is bigger than its stage on purpose.)
        for name, *box, bad in o["facts"]:
            if bad and "canvas" not in name.lower() and "ct-stage" not in name: print(s, k, name, box, bad)
f = D + "/tabs.json"
if os.path.exists(f):
    for k, l in json.load(open(f)).items(): print("tabs", k, [(n.split(" ", 1)[-1], a, c, bad) for n, a, b, c, d, bad in l])
