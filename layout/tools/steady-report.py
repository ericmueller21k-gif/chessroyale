"""What watch-steady saw: python3 steady-report.py <folder> [<main's folder>]. With main's folder, only the lines that lie over something on the branch and not on main, and the boxes that grew a row."""
import json, sys, glob, os
def load(p): return json.load(open(p)) if os.path.exists(p) else None
for f in sorted(glob.glob(sys.argv[1] + "/steady--*.json")):
    d = load(f); m = load(sys.argv[2] + "/" + os.path.basename(f)) if len(sys.argv) > 2 else None; print("==", os.path.basename(f)[8:-5], *(d["errors"][:2]))
    for k in ("king", "boss"):
        v = {l: x for l, x in d[k].items() if x}; w = m and {l: x for l, x in m[k].items() if x}
        most = lambda a: max((len(x["over"]) for x in a.values()), default=0)
        over = {l: x["over"] for l, x in v.items() if x["over"]}
        print(f'  {k}: {len(v)} of {len(d[k])} lines shown, cut {[l for l, x in v.items() if x["cut"]][:4]}, past {[l for l, x in v.items() if x["out"]][:4]}, over something {len(over)}' + (f' (main {sum(1 for x in w.values() if x["over"])} of {len(w)})' if w else ""), [(l[:50], o[:3]) for l, o in over.items() if not w or (l in w and not w[l]["over"])][:4])
        if w: print("     taller than on main:", [(l[:50], w[l]["box"][2:], x["box"][2:]) for l, x in v.items() if l in w and x["box"][3] > w[l]["box"][3] + 3][:8], "tallest", max(x["box"][3] for x in v.values()), "main", max(x["box"][3] for x in w.values()), "smallest letters", min(x["font"] for x in v.values()))
    print("  typed", len(d["typed"]), "moved", [(t["line"][:40], t["moved"]) for t in d["typed"] if t["moved"]], "changed size", [(t["line"][:40], t["boxes"]) for t in d["typed"] if len(t["boxes"]) > 1], "not seen", [t["line"][:40] for t in d["typed"] if not t["frames"]])
