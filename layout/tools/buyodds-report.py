"""What watch-buyodds saw: python3 buyodds-report.py <folder> [<main's folder>]: each window's room, the least gap between two gems, what's wrong, what scrolls, and what of that main has too."""
import json, sys, glob, os
for f in sorted(glob.glob(sys.argv[1] + "/buyodds--*.json")):
    d = json.load(open(f)); m = sys.argv[2] + "/" + os.path.basename(f) if len(sys.argv) > 2 else ""; m = json.load(open(m))["seen"] if m and os.path.exists(m) else {}
    print("==", os.path.basename(f)[9:-5], d["errors"][:2] or "")
    for n, a in d["seen"].items():
        if a.get("none"): print("  ", n, "NO WINDOW"); continue
        o = m.get(n) or {}; odd = a["bad"] + [b for b in a["btn"] if "OFF" in b or "UNDER" in b]; was = set((o.get("bad") or []) + [b for b in o.get("btn", []) if "OFF" in b or "UNDER" in b])
        print("  ", n, "room", a["room"], "main " + str(o["room"]) if o.get("room") else "", "gap", a["gap"], a["near"] if (a["gap"] or 9) < 5 else "", "px", a["smallest"], "scrolls", a["scrolls"], "main " + str(o.get("scrolls")) if o else "", [x for x in odd if x not in was] or "ok")
