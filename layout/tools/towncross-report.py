#!/usr/bin/env python3
"""towncross-report.py <folder>: watch-towncross's crossings: a town that opened again, you moved, anything counted twice or missing against the fresh page, parts that sit elsewhere, and where Back went."""
import glob, json, sys
for f in sorted(glob.glob(sys.argv[1] + "/cross--*.json")):
    j = json.load(open(f)); print(f.split("cross--")[1][:-5], "errors" if j["errors"] else "ok", *[e[:200] for e in j["errors"]], j.get("toast", "")); first = None
    for s in j["steps"]:
        l, bad = s["live"], []; first = first or l
        c = {k: v for k, v in l["count"].items() if v}
        for k in ("loads", "you", "room", "maze", "path"):
            if l[k] != first[k]: bad.append(f"{k} {first[k]} -> {l[k]}")
        bad += [f"{k} x{v}" for k, v in c.items() if v > 1]
        if s.get("fresh"): bad += [f"{k} live {l['count'][k]} fresh {v}" for k, v in s["fresh"]["count"].items() if v != l["count"][k] and k != ".fr-toast"]
        if max(l["scroll"]) > 0: bad.append(f"scrolls {l['scroll']}" + (" (fresh too)" if s.get("fresh") and max(s["fresh"]["scroll"]) > 0 else ""))
        if s.get("moved"): bad.append(f"{len(s['moved'])} moved: {s['moved'][:4]}")
        for k in ("onlyLive", "onlyFresh"):
            x = [p for p in s.get(k, []) if "tc-line" not in p and "fr-toast" not in p and "fd-btn" not in p]
            if x: bad.append(f"{k} {x[:5]}")
        if s.get("freshFailed"): bad.append("fresh FAILED " + s["freshFailed"][:160])
        print("  ", s["size"], "notice" if l["count"][".fr-toast"] else "", "; ".join(bad)[:700] or "same")
    b = j.get("back"); print("   back:", b and (b["path"], {k: v for k, v in b["count"].items() if v}))
