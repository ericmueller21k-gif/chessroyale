"""lazy-report.py <folder> <main's folder>: what differs between two runs of watch-lazy, page by page: elements that are missing or new, moved or resized (over 1 px), or styled otherwise."""
import glob, json, os, sys
a, b = sys.argv[1], sys.argv[2]; same = 0
for f in sorted(glob.glob(a + "/lazy-*.json")):
    n = os.path.basename(f); g = os.path.join(b, n)
    if not os.path.exists(g): print("ONLY HERE", n); continue
    A, B = json.load(open(f)), json.load(open(g)); P = A["props"]; x, y = A["all"], B["all"]
    x, y = ({k: v for k, v in d.items() if k.split(".")[0] not in ("g", "path", "svg", "rect", "circle", "ellipse", "image", "polygon", "line", "use", "polyline", "text")} for d in (x, y))
    gone, new = [k for k in y if k not in x], [k for k in x if k not in y]
    moved = [f"{k}: {y[k][0]} > {x[k][0]}" for k in x if k in y and any(abs(p - q) > 1 for p, q in zip(x[k][0], y[k][0]))]
    styled = [f"{k}: " + ", ".join(f"{P[i]} {y[k][1][i][:40]} > {x[k][1][i][:40]}" for i in range(len(P)) if x[k][1][i] != y[k][1][i]) for k in x if k in y and x[k][1] != y[k][1]]
    if not (gone or new or moved or styled): same += 1; continue
    print(f"{n[5:-5]} ({len(x)} parts)")
    for w, l in (("gone", gone), ("new", new), ("moved", moved), ("styled", styled)):
        if l: print(f"  {w} {len(l)}: " + "\n      ".join(s[:230] for s in l[: int(os.environ.get("N", 4))]))
print("the same:", same)
