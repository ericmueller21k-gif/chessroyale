#!/usr/bin/env python3
"""pops-report.py <folder> [<main's folder>]: watch-pops' windows: off the middle, past or over the banner, cut, out of reach, not closing; with a second folder, any whose box differs."""
import glob, json, os, sys
def load(d): return {(os.path.basename(f)[:-5].split("--")[2], k): o for f in glob.glob(d + "/pops--*.json") for k, o in json.load(open(f)).items()}
a = load(sys.argv[1]); m = load(sys.argv[2]) if len(sys.argv) > 2 else {}
for (s, k), o in sorted(a.items()):
    if "failed" in o: print(s, k, "FAILED", o["failed"][:110]); continue
    bad = [f"off the middle by {o['offMiddle']}" if abs(o["offMiddle"]) > 1 else "", "over the banner" if o["banner"] and o["onBanner"] > 0 else "", "past the window" if o["out"] else "", f"scrolls inside {o['inside']}" if max(o["inside"]) > 1 else "", f"out of reach {o['covered']}" if o["covered"] else "", o["shut"] if o["shut"] != "closed" else "", "" if o["back"] else "another kind of window", "no banner" if "b" in sys.argv[1][-1:] and not o["banner"] else ""]
    n = m.get((s, k)); d = n and "failed" not in n and n["box"] != o["box"] and f"main has {n['box']}"
    print(s, k, o["box"], "room", o["room"], "|", ", ".join(x for x in bad + [d or ""] if x) or "fine", "" if n or not m or k in ("odds", "champion", "random") else "(not on main)")
