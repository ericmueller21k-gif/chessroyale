"""What a watch-champfx run found: python3 layout/tools/champfx-report.py <folder>. One line per champion and size where a drawing passes its stage, a button can't be tapped or a frame was slow."""
import glob, json, sys
for f in sorted(glob.glob(sys.argv[1] + "/fx--*.json")):
    d = json.load(open(f)); size = f.split("fx--")[1][:-5]; bad = [str(e)[:200] for e in d.pop("errors")]; tab = d.pop("tabMs", None); worst = {}
    for who, r in d.items():
        if isinstance(r, str) or "left" in r:
            print(size, who, r); continue
        w = r["window"]
        if not w or w.get("out") or w.get("covered"): bad.append(f"{who} window {w and (w['box'], w.get('covered'))}")
        for m in ("Strike", "Play a move", "Last Stand"):
            q = r[m]
            for kind in ("fig", "fx", "square"):
                past = [f"{s} {v}" for s, v in zip(("left", "top", "right", "bottom"), q[kind]) if v > 0.5]
                if past: bad.append(f"{who} {m} {kind} past {', '.join(past)}")
            if m != "Last Stand" and not q["seen"]: bad.append(f"{who} {m}: no effect seen")
            worst[m] = max(worst.get(m, 0), q["slow"])
    print(size, len(d), "champions; the tab took", tab, "ms; longest frame", worst); [print("   ", b) for b in bad]
