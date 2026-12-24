"""python3 wait-report.py <watch-wait's folder> [mode]: per reload, the pages shown in order with their ms, and every place the board, list, bar, chat, foot or menu had."""
import json, glob, sys
for f in sorted(glob.glob(sys.argv[1] + "/wait--*.json")):
    if len(sys.argv) > 2 and f"--{sys.argv[2]}--" not in f: continue
    d = json.load(open(f)); fr = d["frames"]; end = fr[-1][0] if fr else 0; runs = []; at = {}
    for i, (t, r) in enumerate(fr):
        n = fr[i + 1][0] if i + 1 < len(fr) else t
        if runs and runs[-1][0] == r["kind"]: runs[-1][2] = n
        else: runs.append([r["kind"], t, n])
        for k in ("board", "list", "bar", "chat", "foot", "menu", "card"):
            if r.get(k) and r["kind"] in ("wait", "game"):
                a = at.setdefault(k, []);
                if not a or a[-1][1:] != [r["kind"], r[k]]: a.append([t, r["kind"], r[k]])
    print("==", f.split("/")[-1][6:-5], "| board before", d["was"], "|", " > ".join(f"{k} {b - a}" for k, a, b in runs), "|", d["errors"] or "")
    boards = {x[2] for x in at.get("board", [])}
    if boards - {d["was"]}: print("   BOARD ELSEWHERE", at["board"][:6])
    for k in ("list", "bar", "chat", "foot", "menu", "card"):
        if len({x[2] for x in at.get(k, [])}) > 1: print("  ", k, [f"{a}ms {b[0]} {c}" for a, b, c in at[k][:7]])
    if d["taps"]:
        for k, x in d["taps"].items(): print("  ", k, "s:", x["buttons"], "|", x["text"][:110])
