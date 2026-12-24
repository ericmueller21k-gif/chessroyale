"""The place column as watch-ties saw it: python3 ties-report.py <folder> [-v]: for each list and case, the column's width, the labels, medals (and whether they fit how many share the place), and the worst px of a label under its fire's badge, its flame, or past its square."""
import json, sys, glob, os, re
from collections import Counter
for f in sorted(glob.glob(sys.argv[1] + "/ties--*.json")):
    d = json.load(open(f)); print("==", os.path.basename(f)[6:-5], d["errors"][:2] or "")
    for n, a in d.items():
        if not isinstance(a, dict): continue
        if not n.endswith(("-sheet", "-narrow")): print("  ", n, "place", a["hud"] and (a["hud"]["t"], "cut", a["hud"]["cut"], "row", a["hud"]["row"]), "page", a["page"])
        for L in a["lists"]:
            if n.endswith("-sheet") != (L["where"] == "sheet"): continue
            R = [r for r in L["rows"] if not r["pin"]]; c = Counter(r["t"] for r in R); bad = []
            for r in R:
                place = int(re.sub(r"\D", "", r["t"]) or 99); tie = r["t"].startswith("T") or c[r["t"]] > 1; want = str(place) if place <= 3 and (not tie or c[r["t"]] <= 3) else ""
                if L["where"] != "mini" and r["medal"] != want: bad.append(f"medal {r['t']} {r['medal'] or 'plain'} for {want or 'plain'} x{c[r['t']]}")
                if r["left"] < 0 or r["right"] < 0: bad.append(f"{r['t']}{' fire ' + r['fire'] if r['fire'] else ''} past its square {min(r['left'], r['right'])}")
                if r["rows"] > 1: bad.append(f"{r['t']} on two rows")
            u = sorted(((r["under"], r["t"], r["fire"]) for r in R if r["under"] is not None), reverse=True); fl = max([r["flame"] for r in R if r["flame"] is not None], default=None)
            print("     ", "beside chat" if n.endswith("-narrow") else L["where"], "col", sorted({r["pos"] for r in R}), "labels", dict(list(c.items())[:9]), "medals", Counter(r["medal"] for r in R if r["medal"]), "px", sorted({r["px"] for r in R}), "under the badge", u[:3], "flame", fl, "BAD" if bad else "ok", dict(Counter(bad)) if bad else "", [(r["t"], r["fire"], r["medal"]) for r in L["rows"] if r["you"]] if "-v" in sys.argv else "")
