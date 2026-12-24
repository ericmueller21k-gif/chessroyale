"""python3 richends-report.py <watch-richends' folder>: one line per page and size: the buttons past the window, how far it scrolls, errors."""
import json, glob, sys
for f in sorted(glob.glob(sys.argv[1] + "/*.json")):
    if "probe" in f: continue
    d = json.load(open(f)); print(d["id"].ljust(15), d["size"].ljust(22), "PAST" if d["off"] else "ok  ", d["off"], d["btn"], d["sc"], d["errors"] or "")
