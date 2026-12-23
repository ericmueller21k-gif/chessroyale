"""What watch-reacts saw: python3 reacts-report.py <folder>. New lines over something no older line of his covers on the same page, cut or past the window; gestures that change his size, move the page, cover words or leave the window."""
import json, sys, glob, re
key = lambda o: re.sub(r" \d+x\d+$", "", o)
for f in sorted(glob.glob(sys.argv[1] + "/reacts--*.json")):
    d = json.load(open(f)); old = {l: x for l, x in d.get("old", {}).items() if x}; new = {l: x for l, x in d["lines"].items() if x}; had = {key(o) for x in old.values() for o in x["over"]}
    if d.get("real"):
        r = d["real"]; print("==", f.split("reacts--")[1][:-5], d["errors"][:2] or "", len(r), "changes, figure sizes", sorted({str(x["fig"]) for x in r if x["fig"]})); i = 0; new = set(d["fresh"])
        while i < len(r):
            k = r[i]["king"]
            if not k or k["says"] not in new: i += 1; continue
            j = i
            while j < len(r) and r[j]["king"] and r[j]["king"]["says"] == k["says"]: j += 1
            run = r[i:j]; end = r[j]["t"] if j < len(r) else run[-1]["t"]; before = r[i - 1]["places"] if i else []
            print("   SAID", repr(k["says"]), f"{(end - run[0]['t']) / 1000:.1f} s", "boxes", len({str(x["king"]["box"]) for x in run}), run[-1]["king"]["box"], "| boss talking: " + run[0]["boss"] if run[0]["boss"] else "", "| PAST THE WINDOW" if any(x["king"]["out"] for x in run) else "", sorted({o for x in run for o in x["king"]["over"]})[:4], "| moved as it came: " + str([(a, b) for a, b in zip(before, run[0]["places"]) if a != b][:3]) if len(before) == len(run[0]["places"]) and before != run[0]["places"] else "")
            i = j
        print("   acts", sorted({str(x["act"]) for x in r})[:12]); continue
    H = lambda a: max((x["box"][3] for x in a.values()), default=0); W = lambda a: max((x["box"][2] for x in a.values()), default=0)
    print("==", f.split("reacts--")[1][:-5], d["errors"][:2] or "", f"{len(new)}/{len(d['lines'])} new, {len(old)} old; tallest {H(new)} (old {H(old)}), widest {W(new)} ({W(old)}), letters {sorted({x['font'] for x in new.values()})}")
    for l, x in new.items():
        n = [o for o in x["over"] if key(o) not in had and not key(o).startswith("piece")]
        if x["cut"] or x["out"] or n: print("   LINE", l, "| cut" if x["cut"] else "", "| past the window" if x["out"] else "", n[:4], x["box"])
    print("   all covers:", sorted({key(o) for x in new.values() for o in x["over"] if not o.startswith("piece")})[:8])
    for g, x in d["gestures"].items():
        if x.get("none"): print("   ", g, "no figure"); continue
        r = x["rest"]; bad = []
        if len(x["sizes"]) > 1 or str(r["pixel"]) not in x["sizes"]: bad.append(f"size {r['pixel']} {x['sizes']}")
        for k in ("clock", "line", "pawn", "name"):
            b = round(r["over"].get(k, 0))
            if x["max"][k] > b + 2: bad.append(f"over {k} {b} -> {x['max'][k]}")
        for k in ("past", "edge"):
            if x["max"][k] > r[k]: bad.append(f"{k} {r[k]} -> {x['max'][k]}")
        if x["moved"]: bad.append(f"moved {x['moved'][:3]}")
        print("   ", g, x["frames"], "frames", "rest", r["box"], "reach", x["box"], bad or "ok")
