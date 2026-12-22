#!/usr/bin/env python3
"""The known-good pictures (layout/good/), from watch-good's output.
  good.py save <out> <screen>[,<screen>] [size,size]   keep these as known good (only after looking at each at full size)
  good.py check <out> [px] [another run's folder]      compare a new run with them: every main part that moved or changed size by more than px (4),
                                                       is gone, or is new. Chat lines, friends' rows and the live game's card differ from
                                                       run to run and are left out.
"""
import json, re, sys
from pathlib import Path
from PIL import Image
GOOD = Path(__file__).resolve().parent.parent / "good"
SIZES = "small-phone-360x640 phone-390x844 big-phone-430x932 tablet-768x1024 tablet-across-1024x768 small-window-900x700 laptop-1366x768 eric-laptop-1536x730 desktop-1920x1080".split()
LIVE = re.compile(r"gline|gchat|\.fr-(row|name|status|list)|player-name|livewin|fp-(offline|empty)|fd-section|\.fp-foot|lw-")
def parts(f): return {k: b for k, b in json.loads(Path(f).read_text())["watch"]["parts"].items() if not LIVE.search(k)}
def save(out, screens, sizes):
    GOOD.mkdir(exist_ok=True)
    for s in screens:
        for z in sizes:
            n = f"{s}--{z}"
            Image.open(f"{out}/{n}.png").convert("RGB").save(GOOD / f"{n}.webp", quality=80, method=6)
            rows = ",\n".join(f"{json.dumps(k)}: {json.dumps([b['x'], b['y'], b['w'], b['h']])}" for k, b in parts(f"{out}/{n}.json").items())
            (GOOD / f"{n}.json").write_text("{\n" + rows + "\n}\n")
            print("saved", n)
def check(out, px, against):
    for g in sorted(Path(against).glob("*.json") if against else GOOD.glob("*.json")):
        f = Path(out) / g.name
        if not f.exists(): continue
        a = {k: [v["x"], v["y"], v["w"], v["h"]] for k, v in parts(g).items()} if against else json.loads(g.read_text())
        b = {k: [v["x"], v["y"], v["w"], v["h"]] for k, v in parts(f).items()}
        moved = {k: (a[k], b[k]) for k in a if k in b and max(abs(p - q) for p, q in zip(a[k], b[k])) > px}
        gone, new = [k for k in a if k not in b], [k for k in b if k not in a]
        print(f"{g.stem}: " + ("same" if not (moved or gone or new) else f"{len(moved)} moved, {len(gone)} gone, {len(new)} new"))
        for k, (p, q) in list(moved.items())[:6]: print(f"   {k}: {p} -> {q}")
        for k in gone[:4]: print("   gone:", k)
        for k in new[:4]: print("   new:", k)
if __name__ == "__main__":
    if len(sys.argv) < 3: sys.exit(__doc__)
    if sys.argv[1] == "save": save(sys.argv[2], sys.argv[3].split(","), sys.argv[4].split(",") if len(sys.argv) > 4 else SIZES)
    else: check(sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 4, sys.argv[4] if len(sys.argv) > 4 else None)
