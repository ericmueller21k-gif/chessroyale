"""What watch-likely saw against main: python3 likely-report.py <folder> <main's folder>: each line whose rows, box or fit differ from main's (matched by its page and place), and any cut or past the window."""
import json, sys, glob, os
for f in sorted(glob.glob(sys.argv[1] + "/likely--*.json")):
    d = json.load(open(f)); m = sys.argv[2] + "/" + os.path.basename(f); m = json.load(open(m)) if os.path.exists(m) else {}
    print("==", os.path.basename(f)[8:-5], "pages", [k for k in d if k != "ids"] if "-v" in sys.argv else len(d) - 1)
    for n, a in d.items():
        if n == "ids": continue
        o = m.get(n); o is None and print("  ", n, "not on main")
        if o is not None and len(o) != len(a): print("  ", n, "lines", len(a), "main", len(o), [x["t"][:50] for x in a], "|", [x["t"][:50] for x in o])
        for x, y in zip(a, o or a):
            if x["cut"] or x["past"] > 0: print("  ", n, "CUT", x["cut"], x["past"], x["t"][:80])
            if (x["rows"], x["box"]) != (y["rows"], y["box"]) : print("  ", n, "rows", y["rows"], "->", x["rows"], "box", y["box"], "->", x["box"], x["t"][:90])
