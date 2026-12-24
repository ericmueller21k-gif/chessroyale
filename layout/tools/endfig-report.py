"""endfig-report.py <folder> <main's>: per size and page, every boss's drawn size against main's (his scale and your pawn's height, 1.00 = main's), how far Play again's foot is from the window's (minus: past it), what overlaps, touches words, or moved once shown."""
import glob, json, os, re, sys
a, b = sys.argv[1], sys.argv[2]; T = {}
for f in glob.glob(a + "/endfig--*.json"):
    boss, size = re.match(r"endfig--(.+?)--(.+)\.json", os.path.basename(f)).groups(); g = os.path.join(b, os.path.basename(f)); m = json.load(open(g)) if os.path.exists(g) else {}
    for page, d in json.load(open(f)).items(): T.setdefault((size, page), []).append((boss, d, m.get(page)))
P = ".actions .btn-primary"; L = ".actions .btn:last-child"
for (size, page), rows in sorted(T.items()):
    out = []; notes = []
    for boss, d, m in sorted(rows, key=lambda r: r[0]):
        foot = lambda q, k: round(q["window"] - q["boxes"][k][3]) if q and k in q["boxes"] else None
        k = d["scale"] / m["scale"] if m and m["scale"] else 0; pw = d["pawn"] / m["pawn"] if m and m["pawn"] else 0
        out.append((k, f"{boss} {k:.2f}/{pw:.2f} foot {foot(d, P)} (main {foot(m, P)}) home {foot(d, L)}"))
        for w, l, ml in (("over", d["over"], m and m["over"]), ("words", d["texts"], m and m["texts"]), ("moved", d["moved"], m and m["moved"])):
            if l: notes.append(f"    {boss} {w}: {'; '.join(l[:3])[:260]}  | main: {'; '.join((ml or [])[:2])[:120]}")
        if d["wide"] > 0: notes.append(f"    {boss} wider than the window by {d['wide']}")
    out.sort(); print(f"\n{size} {page}: smallest against main:"); print("  " + "\n  ".join(o for _, o in out[: int(os.environ.get('N', 5))])); print("\n".join(notes[: int(os.environ.get('M', 12))]))
