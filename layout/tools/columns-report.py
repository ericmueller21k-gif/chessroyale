"""What watch-columns saw, a line a window: python3 columns-report.py <folder>
board: its width; menu: the side menu's width, + with labels; list, moves, chat: width x height; then what's wrong."""
import json, sys, glob, os
for f in sorted(glob.glob(sys.argv[1] + "/columns--*.json")):
    d = json.load(open(f)); print("==", os.path.basename(f)[9:-5], "errors", d["errors"][:2])
    for k, v in d["out"].items():
        q = v["quiet"]; r = q["r"]; s = lambda n: "none" if not r.get(n) else f'{r[n][2]-r[n][0]}x{r[n][3]-r[n][1]}'
        bad = []
        if q["lap"]: bad.append(("laps", q["lap"]))
        if q["out"] or v["says"]["out"]: bad.append(("past", q["out"] or v["says"]["out"]))
        if q["scroll"] != [0, 0]: bad.append(("scroll", q["scroll"]))
        for b in v["says"]["bubbles"]:
            if b["over"] or b["out"] or b["cut"]: bad.append(("bubble", b["cls"][:20], b["over"], "past" if b["out"] else "", "cut" if b["cut"] else ""))
        w = v["watch"]
        for n in ("covered", "spill", "clash"):
            if w.get(n): bad.append((n, [x.get("text") or x.get("label") or json.dumps(x)[:120] for x in w[n]][:4]))
        print(f'  {k} {v["phase"]} {"3" if q["wide"] else "2"} board {s("board")} menu {s("menu")}{"+" if q["labels"] else ""} list {s("list")} moves {s("moves")} chat {s("chat")} lines {q.get("lines")} boss {s("boss")} bubbles {len(v["says"]["bubbles"])}', *bad)
