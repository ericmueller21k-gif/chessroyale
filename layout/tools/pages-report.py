#!/usr/bin/env python3
"""pages-report.py <folder>: what watch-pages flagged, per size and page: errors, scroll, words cut or running out, words over words, covered buttons. Prints only what has something."""
import json, sys
from pathlib import Path
for f in sorted(Path(sys.argv[1]).glob("p--*.json")):
    for page, o in json.loads(f.read_text()).items():
        w = o["watch"]; bits = []
        if o["errors"]: bits.append("errors " + "; ".join(o["errors"])[:160])
        if o["scroll"][0] > 0: bits.append(f"scrolls sideways {o['scroll'][0]}")
        for k in ("spill", "clash", "covered", "small"):
            # (Known and harmless: the XP count's line height, the names and the logo that can also be tapped.)
            w[k] = [x for x in w.get(k, []) if not any(q in str(x) for q in ("es-earned-num", "button.player-name", "fd-logo", "XP EARNED"))]
            if w[k]: bits.append(f"{k}: " + "; ".join(json.dumps(x, ensure_ascii=False)[:110] for x in w[k][:4]))
        if bits: print(f"{f.stem[3:]} {page}: " + " | ".join(bits))
