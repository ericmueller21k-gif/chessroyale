"""The numbers of the rooms' A/B as a Markdown table.

  python3 scripts/rooms-ab/table.py <true summary.json> <floor-aside summary.json>

`true`: the old room against the new one. `floor aside`: the old room with its back drawn the 2D way (`?back=2d`, the floor laid in
blocks as the new engine lays it) against the new one, so what's left is everything but the floor's blocks. Each cell: the share of
pixels a channel more than 8 of 255 apart / more than 48 apart.
"""
import json
import sys

true = {r["name"]: r for r in json.load(open(sys.argv[1])) if "over8" in r}
aside = {r["name"]: r for r in json.load(open(sys.argv[2])) if "over8" in r} if len(sys.argv) > 2 else {}
rooms = sorted({n.split(".")[0] for n in true}, key=lambda r: (r.startswith("intro-"), r))
cell = lambda r: f"{r['over8']:.1f}% / {r['over48']:.2f}%" if r else ""
print("| Room | Phone, start view | floor aside | Phone, Close | floor aside | Computer, start view | floor aside | Computer, Close | floor aside |")
print("| - | - | - | - | - | - | - | - | - |")
for room in rooms:
    if room.startswith("intro-"):
        continue
    row = [room]
    for size in ("phone", "desktop"):
        for view in ("out", "close"):
            k = f"{room}.{size}.{view}"
            row += [cell(true.get(k)), cell(aside.get(k))]
    print("| " + " | ".join(row) + " |")
intros = sorted(n for n in true if n.startswith("intro-"))
if intros:
    print("\n| Intro still | differ |\n| - | - |")
    for n in intros:
        print(f"| {n} | {cell(true[n])} |")
