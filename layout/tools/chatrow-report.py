"""python3 chatrow-report.py <watch-chatrow's folder> [main's]: buttons a finger can't reach, lines whole in the feed, the field's width, words cut; with main's folder, every button or box that differs."""
import json, glob, sys, os
for f in sorted(glob.glob(sys.argv[1] + "/chatrow--*.json")):
    d = json.load(open(f)); m = None
    if len(sys.argv) > 2 and os.path.exists(sys.argv[2] + "/" + os.path.basename(f)): m = json.load(open(sys.argv[2] + "/" + os.path.basename(f)))
    print("==", os.path.basename(f)[9:-5])
    for k, s in d.items():
        if not isinstance(s, dict): print("  ", k, s); continue
        bad = [f"{b['name']} {b['box']} under {b['hit']}" for b in s["all"] if b["hit"] not in ("itself", "off the screen")]
        c = [f"{x['title']} box {x['box']} feed {x['feed']} whole {x['whole']}/{x['lines']} field {x['field']} room {x['inside']}" for x in s["chat"]]
        print("  ", k.ljust(12), " | ".join(c), "| COVERED " + "; ".join(bad) if bad else "", "| CUT " + "; ".join(s["cut"]) if s["cut"] else "", f"| WIDE {s['wide']}" if s["wide"] > 0 else "")
        if m and isinstance(m.get(k), dict):
            A = {(b["name"], i): b["box"] for i, b in enumerate(s["all"])}; B = {(b["name"], i): b["box"] for i, b in enumerate(m[k]["all"])}
            diff = [f"{q[0]} {B.get(q)} > {A.get(q)}" for q in list(A) + [x for x in B if x not in A] if not A.get(q) or not B.get(q) or any(abs(x - y) > 1 for x, y in zip(A[q], B[q]))]
            print("      against main:", "; ".join(diff[:8]) if diff else "the same")
