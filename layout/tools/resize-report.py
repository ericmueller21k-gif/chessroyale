#!/usr/bin/env python3
"""resize-report.py <folder>: what watch-resize and watch-rematch found, one line per screen and size."""
import json, sys
from pathlib import Path
for f in sorted(Path(sys.argv[1]).glob("resize--*.json")):
    for r in json.loads(f.read_text()):
        n = (len(r["moved"]), len(r["onlyResized"]), len(r["onlyFresh"]))
        print(f"{f.stem[8:]} {r['size']}: " + ("same" if not any(n) else "%d moved, %d only resized, %d only fresh" % n))
        for k, a, b in r["moved"][:5]: print(f"    {k}: resized {a} | fresh {b}")
        for w in ("onlyResized", "onlyFresh"):
            if r[w]: print(f"    {w}:", ", ".join(r[w][:5]))
